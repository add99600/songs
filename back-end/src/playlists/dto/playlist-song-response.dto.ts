import { PlaylistSong } from '../entities/playlist-song.entity';

/**
 * Spring `PlaylistSongResponse` 동등.
 */
export class PlaylistSongResponse {
  id!: number;
  songId!: string;
  songNo?: string | null;
  songTitle?: string | null;
  songSinger?: string | null;
  songBrand?: string | null;
  sortOrder!: number;
  lyricsNote?: string | null;
  extraInfo?: string | null;
  addedAt!: string;

  static from(ps: PlaylistSong): PlaylistSongResponse {
    const r = new PlaylistSongResponse();
    r.id = Number(ps.id);
    r.songId = ps.songId;
    r.songNo = ps.songNo ?? null;
    r.songTitle = ps.songTitle ?? null;
    r.songSinger = ps.songSinger ?? null;
    r.songBrand = ps.songBrand ?? null;
    r.sortOrder = ps.sortOrder;
    r.lyricsNote = ps.lyricsNote ?? null;
    r.extraInfo = ps.extraInfo ?? null;
    r.addedAt = ps.addedAt instanceof Date ? ps.addedAt.toISOString() : String(ps.addedAt);
    return r;
  }
}
