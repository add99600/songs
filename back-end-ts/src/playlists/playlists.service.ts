import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { User } from '../auth/entities/user.entity';
import { AddSongRequest } from './dto/add-song.request';
import { CreatePlaylistRequest } from './dto/create-playlist.request';
import { PlaylistResponse } from './dto/playlist-response.dto';
import { PlaylistSongResponse } from './dto/playlist-song-response.dto';
import { UpdatePlaylistRequest } from './dto/update-playlist.request';
import { PlaylistShare } from './entities/playlist-share.entity';
import { PlaylistSong } from './entities/playlist-song.entity';
import { Playlist } from './entities/playlist.entity';

/**
 * Spring `PlaylistService` 동등 비즈니스 로직.
 *
 * 권한 모델:
 * - 소유자: 모든 작업 가능 (수정/삭제/곡 추가/삭제)
 * - 공유받은 사용자: 곡 목록 조회 가능 (현재 Spring 동작과 일치)
 * - 공개 플레이리스트: 누구나 조회 가능
 *
 * 트랜잭션: 쓰기 메소드는 명시적으로 DataSource.transaction()으로 감싼다.
 *   Spring `@Transactional`와 동등한 안전성 보장. Read 메소드는 단일 쿼리라 별도 트랜잭션 불필요.
 */
@Injectable()
export class PlaylistsService {
  constructor(
    @InjectRepository(Playlist) private readonly playlistRepo: Repository<Playlist>,
    @InjectRepository(PlaylistSong) private readonly songRepo: Repository<PlaylistSong>,
    @InjectRepository(PlaylistShare) private readonly shareRepo: Repository<PlaylistShare>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Playlist CRUD ─────────────────────────────────────────────────

  async getPlaylistsByUserId(userId: number): Promise<PlaylistResponse[]> {
    const list = await this.playlistRepo.find({
      where: { ownerId: String(userId) },
      order: { createdAt: 'DESC' },
    });
    return list.map(PlaylistResponse.from);
  }

  async getPublicPlaylists(): Promise<PlaylistResponse[]> {
    const list = await this.playlistRepo.find({
      where: { isPublic: true },
      order: { createdAt: 'DESC' },
    });
    return list.map(PlaylistResponse.from);
  }

  /** 단일 플레이리스트 조회 (PR #5 추가 분 — 소유자/공개/공유 접근 가능). */
  async getPlaylistById(playlistId: number, userId: number): Promise<PlaylistResponse> {
    const playlist = await this.findPlaylistOrThrow(playlistId);
    await this.verifyReadAccess(playlist, userId);
    return PlaylistResponse.from(playlist);
  }

  async createPlaylist(userId: number, request: CreatePlaylistRequest): Promise<PlaylistResponse> {
    const owner = await this.userRepo.findOne({ where: { id: String(userId) } });
    if (!owner) throw new NotFoundException(`사용자를 찾을 수 없습니다. id=${userId}`);

    const playlist = this.playlistRepo.create({
      owner,
      ownerId: owner.id,
      name: request.name,
      description: request.description ?? null,
      isPublic: request.isPublic ?? false,
    });
    const saved = await this.playlistRepo.save(playlist);
    return PlaylistResponse.from(saved);
  }

  async updatePlaylist(
    userId: number,
    playlistId: number,
    request: UpdatePlaylistRequest,
  ): Promise<PlaylistResponse> {
    const playlist = await this.findPlaylistOrThrow(playlistId);
    PlaylistsService.verifyOwner(playlist, userId);

    playlist.name = request.name;
    playlist.description = request.description ?? null;
    playlist.isPublic = request.isPublic ?? false;

    const saved = await this.playlistRepo.save(playlist);
    return PlaylistResponse.from(saved);
  }

  async deletePlaylist(userId: number, playlistId: number): Promise<void> {
    const playlist = await this.findPlaylistOrThrow(playlistId);
    PlaylistsService.verifyOwner(playlist, userId);

    // 단일 트랜잭션으로 곡 매핑 + 플레이리스트 삭제 (Spring @Transactional 동등)
    await this.dataSource.transaction(async (manager) => {
      await manager.delete(PlaylistSong, { playlistId: playlist.id });
      await manager.delete(Playlist, { id: playlist.id });
    });
  }

  // ─── Playlist Songs ────────────────────────────────────────────────

  async getSongsByPlaylistId(
    playlistId: number,
    userId: number,
  ): Promise<PlaylistSongResponse[]> {
    const playlist = await this.findPlaylistOrThrow(playlistId);
    await this.verifyReadAccess(playlist, userId);

    const songs = await this.songRepo.find({
      where: { playlistId: playlist.id },
      order: { sortOrder: 'ASC' },
    });
    return songs.map(PlaylistSongResponse.from);
  }

  async addSong(
    userId: number,
    playlistId: number,
    request: AddSongRequest,
  ): Promise<PlaylistSongResponse> {
    return this.dataSource.transaction(async (manager) => {
      const playlist = await manager.findOne(Playlist, { where: { id: String(playlistId) } });
      if (!playlist) {
        throw new NotFoundException(`플레이리스트를 찾을 수 없습니다. id=${playlistId}`);
      }
      PlaylistsService.verifyOwner(playlist, userId);

      const exists = await manager.exists(PlaylistSong, {
        where: { playlistId: playlist.id, songId: request.songId },
      });
      if (exists) {
        throw new ConflictException(
          `이미 플레이리스트에 추가된 곡입니다. songId=${request.songId}`,
        );
      }

      // 다음 sort_order는 MAX(sort_order) + 1
      const max = await manager
        .createQueryBuilder(PlaylistSong, 'ps')
        .select('MAX(ps.sortOrder)', 'max')
        .where('ps.playlistId = :pid', { pid: playlist.id })
        .getRawOne<{ max: number | null }>();
      const nextOrder = (max?.max ?? -1) + 1;

      const entity = manager.create(PlaylistSong, {
        playlist,
        playlistId: playlist.id,
        songId: request.songId,
        songNo: request.songNo ?? null,
        songTitle: request.title,
        songSinger: request.singer,
        songBrand: request.brand ?? null,
        sortOrder: nextOrder,
      });
      const saved = await manager.save(PlaylistSong, entity);
      return PlaylistSongResponse.from(saved);
    });
  }

  async removeSong(userId: number, playlistId: number, songId: string): Promise<void> {
    const playlist = await this.findPlaylistOrThrow(playlistId);
    PlaylistsService.verifyOwner(playlist, userId);

    const ps = await this.songRepo.findOne({
      where: { playlistId: playlist.id, songId },
    });
    if (!ps) {
      throw new NotFoundException(`플레이리스트에서 곡을 찾을 수 없습니다. songId=${songId}`);
    }
    await this.songRepo.delete({ id: ps.id });
  }

  // ─── Shares ────────────────────────────────────────────────────────

  async getSharedPlaylists(userId: number): Promise<PlaylistResponse[]> {
    const shares = await this.shareRepo.find({
      where: { sharedWithUserId: String(userId) },
      relations: { playlist: true },
    });
    return shares
      .map((s) => s.playlist)
      .filter((p): p is Playlist => Boolean(p))
      .map(PlaylistResponse.from);
  }

  // ─── private helpers ───────────────────────────────────────────────

  private async findPlaylistOrThrow(playlistId: number): Promise<Playlist> {
    const p = await this.playlistRepo.findOne({ where: { id: String(playlistId) } });
    if (!p) throw new NotFoundException(`플레이리스트를 찾을 수 없습니다. id=${playlistId}`);
    return p;
  }

  /** 읽기 접근권 검증: 소유자/공개/공유 사용자만 통과. */
  private async verifyReadAccess(playlist: Playlist, userId: number): Promise<void> {
    if (playlist.isPublic) return;
    if (playlist.ownerId === String(userId)) return;

    const isShared = await this.shareRepo.exists({
      where: { playlistId: playlist.id, sharedWithUserId: String(userId) },
    });
    if (!isShared) {
      throw new ForbiddenException('해당 플레이리스트에 대한 권한이 없습니다.');
    }
  }

  /** 소유자 검증 — 쓰기 작업 전용. */
  private static verifyOwner(playlist: Playlist, userId: number): void {
    if (playlist.ownerId !== String(userId)) {
      throw new ForbiddenException('해당 플레이리스트에 대한 권한이 없습니다.');
    }
  }
}
