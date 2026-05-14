import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, ObjectLiteral, Repository } from 'typeorm';
import { User } from '../auth/entities/user.entity';
import { PlaylistShare } from './entities/playlist-share.entity';
import { PlaylistSong } from './entities/playlist-song.entity';
import { Playlist } from './entities/playlist.entity';
import { PlaylistsService } from './playlists.service';

function makeRepo<T extends ObjectLiteral>(): jest.Mocked<Repository<T>> {
  return {
    find: jest.fn(),
    findOne: jest.fn(),
    exists: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
    createQueryBuilder: jest.fn(),
  } as unknown as jest.Mocked<Repository<T>>;
}

function makePlaylist(id: string, ownerId: string, isPublic = false): Playlist {
  return {
    id,
    ownerId,
    owner: { id: ownerId } as User,
    name: 'My List',
    description: null,
    isPublic,
    createdAt: new Date('2024-01-01T00:00:00Z'),
    updatedAt: new Date('2024-01-01T00:00:00Z'),
  };
}

describe('PlaylistsService — read access control', () => {
  let playlistRepo: jest.Mocked<Repository<Playlist>>;
  let songRepo: jest.Mocked<Repository<PlaylistSong>>;
  let shareRepo: jest.Mocked<Repository<PlaylistShare>>;
  let userRepo: jest.Mocked<Repository<User>>;
  let svc: PlaylistsService;

  beforeEach(() => {
    playlistRepo = makeRepo<Playlist>();
    songRepo = makeRepo<PlaylistSong>();
    shareRepo = makeRepo<PlaylistShare>();
    userRepo = makeRepo<User>();
    svc = new PlaylistsService(
      playlistRepo,
      songRepo,
      shareRepo,
      userRepo,
      {} as DataSource,
    );
  });

  it('owner can read private playlist', async () => {
    playlistRepo.findOne.mockResolvedValue(makePlaylist('1', '42', false));
    songRepo.find.mockResolvedValue([]);

    await expect(svc.getSongsByPlaylistId(1, 42)).resolves.toEqual([]);
    expect(shareRepo.exists).not.toHaveBeenCalled();
  });

  it('public playlist readable by anyone', async () => {
    playlistRepo.findOne.mockResolvedValue(makePlaylist('1', '999', true));
    songRepo.find.mockResolvedValue([]);

    await expect(svc.getSongsByPlaylistId(1, 42)).resolves.toEqual([]);
    expect(shareRepo.exists).not.toHaveBeenCalled();
  });

  it('shared user can read private playlist', async () => {
    playlistRepo.findOne.mockResolvedValue(makePlaylist('1', '999', false));
    shareRepo.exists.mockResolvedValue(true);
    songRepo.find.mockResolvedValue([]);

    await expect(svc.getSongsByPlaylistId(1, 42)).resolves.toEqual([]);
    expect(shareRepo.exists).toHaveBeenCalledWith({
      where: { playlistId: '1', sharedWithUserId: '42' },
    });
  });

  it('non-owner non-shared user gets ForbiddenException for private playlist', async () => {
    playlistRepo.findOne.mockResolvedValue(makePlaylist('1', '999', false));
    shareRepo.exists.mockResolvedValue(false);

    await expect(svc.getSongsByPlaylistId(1, 42)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('missing playlist throws NotFoundException', async () => {
    playlistRepo.findOne.mockResolvedValue(null);

    await expect(svc.getSongsByPlaylistId(999, 42)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('getPlaylistById applies same access rules', async () => {
    // private + non-owner + non-shared
    playlistRepo.findOne.mockResolvedValue(makePlaylist('1', '999', false));
    shareRepo.exists.mockResolvedValue(false);

    await expect(svc.getPlaylistById(1, 42)).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('PlaylistsService — owner-only write operations', () => {
  let playlistRepo: jest.Mocked<Repository<Playlist>>;
  let svc: PlaylistsService;

  beforeEach(() => {
    playlistRepo = makeRepo<Playlist>();
    svc = new PlaylistsService(
      playlistRepo,
      makeRepo<PlaylistSong>(),
      makeRepo<PlaylistShare>(),
      makeRepo<User>(),
      {} as DataSource,
    );
  });

  it('updatePlaylist by non-owner throws Forbidden', async () => {
    playlistRepo.findOne.mockResolvedValue(makePlaylist('1', '999', false));
    await expect(
      svc.updatePlaylist(42, 1, { name: 'new' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('updatePlaylist by owner succeeds', async () => {
    const p = makePlaylist('1', '42', false);
    playlistRepo.findOne.mockResolvedValue(p);
    playlistRepo.save.mockImplementation(async (e) => e as Playlist);

    const r = await svc.updatePlaylist(42, 1, {
      name: 'New Name',
      description: 'd',
      isPublic: true,
    });
    expect(r.name).toBe('New Name');
    expect(r.isPublic).toBe(true);
    expect(p.name).toBe('New Name');
    expect(p.description).toBe('d');
    expect(p.isPublic).toBe(true);
  });

  it('removeSong by non-owner throws Forbidden', async () => {
    playlistRepo.findOne.mockResolvedValue(makePlaylist('1', '999', false));
    await expect(svc.removeSong(42, 1, 'song-id')).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('PlaylistsService — addSong transaction logic', () => {
  let playlistRepo: jest.Mocked<Repository<Playlist>>;
  let songRepo: jest.Mocked<Repository<PlaylistSong>>;
  let svc: PlaylistsService;
  let txManager: {
    findOne: jest.Mock;
    exists: jest.Mock;
    createQueryBuilder: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };

  beforeEach(() => {
    playlistRepo = makeRepo<Playlist>();
    songRepo = makeRepo<PlaylistSong>();

    txManager = {
      findOne: jest.fn(),
      exists: jest.fn(),
      createQueryBuilder: jest.fn(),
      create: jest.fn().mockImplementation((_E, data) => data),
      save: jest
        .fn()
        .mockImplementation(async (_E, e) => ({ ...e, id: '1', addedAt: new Date() })),
    };

    const dataSource = {
      transaction: jest.fn().mockImplementation(async (cb) => cb(txManager)),
    } as unknown as DataSource;

    svc = new PlaylistsService(
      playlistRepo,
      songRepo,
      makeRepo<PlaylistShare>(),
      makeRepo<User>(),
      dataSource,
    );
  });

  it('addSong: rejects duplicate', async () => {
    txManager.findOne.mockResolvedValue(makePlaylist('1', '42'));
    txManager.exists.mockResolvedValue(true);

    await expect(
      svc.addSong(42, 1, {
        songId: 'dup',
        title: 't',
        singer: 's',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('addSong: computes sortOrder = MAX + 1 when songs exist', async () => {
    txManager.findOne.mockResolvedValue(makePlaylist('1', '42'));
    txManager.exists.mockResolvedValue(false);
    txManager.createQueryBuilder.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({ max: 7 }),
    });

    const r = await svc.addSong(42, 1, {
      songId: 's-new',
      title: 'T',
      singer: 'S',
      brand: 'tj',
    });
    expect(r.sortOrder).toBe(8);
    expect(r.songId).toBe('s-new');
  });

  it('addSong: sortOrder = 0 when playlist is empty', async () => {
    txManager.findOne.mockResolvedValue(makePlaylist('1', '42'));
    txManager.exists.mockResolvedValue(false);
    txManager.createQueryBuilder.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({ max: null }),
    });

    const r = await svc.addSong(42, 1, { songId: 'first', title: 'T', singer: 'S' });
    expect(r.sortOrder).toBe(0);
  });

  it('addSong: non-owner throws Forbidden inside transaction', async () => {
    txManager.findOne.mockResolvedValue(makePlaylist('1', '999'));
    await expect(
      svc.addSong(42, 1, { songId: 's', title: 't', singer: 's' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('addSong: missing playlist throws NotFound inside transaction', async () => {
    txManager.findOne.mockResolvedValue(null);
    await expect(
      svc.addSong(42, 999, { songId: 's', title: 't', singer: 's' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('PlaylistsService — list methods', () => {
  it('getPlaylistsByUserId filters by ownerId (string-converted) and sorts desc', async () => {
    const repo = makeRepo<Playlist>();
    repo.find.mockResolvedValue([makePlaylist('1', '42')]);
    const svc = new PlaylistsService(
      repo,
      makeRepo<PlaylistSong>(),
      makeRepo<PlaylistShare>(),
      makeRepo<User>(),
      {} as DataSource,
    );

    await svc.getPlaylistsByUserId(42);
    expect(repo.find).toHaveBeenCalledWith({
      where: { ownerId: '42' },
      order: { createdAt: 'DESC' },
    });
  });

  it('getPublicPlaylists filters by isPublic=true', async () => {
    const repo = makeRepo<Playlist>();
    repo.find.mockResolvedValue([]);
    const svc = new PlaylistsService(
      repo,
      makeRepo<PlaylistSong>(),
      makeRepo<PlaylistShare>(),
      makeRepo<User>(),
      {} as DataSource,
    );

    await svc.getPublicPlaylists();
    expect(repo.find).toHaveBeenCalledWith({
      where: { isPublic: true },
      order: { createdAt: 'DESC' },
    });
  });
});
