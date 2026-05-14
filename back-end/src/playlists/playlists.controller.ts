import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentUserId } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AddSongRequest } from './dto/add-song.request';
import { CreatePlaylistRequest } from './dto/create-playlist.request';
import { PlaylistResponse } from './dto/playlist-response.dto';
import { PlaylistSongResponse } from './dto/playlist-song-response.dto';
import { UpdatePlaylistRequest } from './dto/update-playlist.request';
import { PlaylistsService } from './playlists.service';

/**
 * Spring `PlaylistController` 엔드포인트와 동일 매핑.
 *
 * 모든 엔드포인트는 JwtAuthGuard 적용 (단, /public은 SecurityConfig에서 permitAll 처리됨).
 * NestJS에서도 동일하게 /public만 가드 미적용하고, 나머지는 가드 적용.
 */
@Controller('api/playlists')
export class PlaylistsController {
  constructor(private readonly service: PlaylistsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  getMyPlaylists(@CurrentUserId() userId: number): Promise<PlaylistResponse[]> {
    return this.service.getPlaylistsByUserId(userId);
  }

  /** 공개 플레이리스트는 비인증 접근 허용. */
  @Get('public')
  getPublicPlaylists(): Promise<PlaylistResponse[]> {
    return this.service.getPublicPlaylists();
  }

  /** 공유받은 플레이리스트 목록 — 정적 경로이므로 :id 위에 배치. */
  @Get('shared')
  @UseGuards(JwtAuthGuard)
  getSharedPlaylists(@CurrentUserId() userId: number): Promise<PlaylistResponse[]> {
    return this.service.getSharedPlaylists(userId);
  }

  /** 단일 플레이리스트 조회 (소유자/공개/공유 사용자만). */
  @Get(':id')
  @UseGuards(JwtAuthGuard)
  getPlaylistById(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<PlaylistResponse> {
    return this.service.getPlaylistById(id, userId);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  createPlaylist(
    @CurrentUserId() userId: number,
    @Body() request: CreatePlaylistRequest,
  ): Promise<PlaylistResponse> {
    return this.service.createPlaylist(userId, request);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  updatePlaylist(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() request: UpdatePlaylistRequest,
  ): Promise<PlaylistResponse> {
    return this.service.updatePlaylist(userId, id, request);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  deletePlaylist(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    return this.service.deletePlaylist(userId, id);
  }

  // ─── Playlist Songs ────────────────────────────────────────────────

  @Get(':playlistId/songs')
  @UseGuards(JwtAuthGuard)
  getSongs(
    @CurrentUserId() userId: number,
    @Param('playlistId', ParseIntPipe) playlistId: number,
  ): Promise<PlaylistSongResponse[]> {
    return this.service.getSongsByPlaylistId(playlistId, userId);
  }

  @Post(':id/songs')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  addSong(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() request: AddSongRequest,
  ): Promise<PlaylistSongResponse> {
    return this.service.addSong(userId, id, request);
  }

  @Delete(':id/songs/:songId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  removeSong(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Param('songId') songId: string,
  ): Promise<void> {
    return this.service.removeSong(userId, id, songId);
  }
}
