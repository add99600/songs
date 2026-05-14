import { PlaylistSong } from '../entities/playlist-song.entity';
import { PlaylistSongResponse } from './playlist-song-response.dto';

describe('PlaylistSongResponse.from (Spring parity)', () => {
  const base: PlaylistSong = {
    id: '11',
    playlistId: '1',
    playlist: { id: '1' } as never,
    songId: 'song-abc',
    songNo: '12345',
    songTitle: 'Spring Day',
    songSinger: 'BTS',
    songBrand: 'tj',
    sortOrder: 3,
    lyricsNote: null,
    extraInfo: null,
    addedAt: new Date('2024-01-15T10:30:00Z'),
  };

  it('extracts all 10 fields with id as number, dates as ISO', () => {
    const r = PlaylistSongResponse.from(base);
    expect(r).toEqual({
      id: 11,
      songId: 'song-abc',
      songNo: '12345',
      songTitle: 'Spring Day',
      songSinger: 'BTS',
      songBrand: 'tj',
      sortOrder: 3,
      lyricsNote: null,
      extraInfo: null,
      addedAt: '2024-01-15T10:30:00.000Z',
    });
  });

  it('nullable fields default to null (matches Spring null serialization)', () => {
    const r = PlaylistSongResponse.from({
      ...base,
      songNo: undefined,
      songTitle: undefined,
      songSinger: undefined,
      songBrand: undefined,
      lyricsNote: undefined,
      extraInfo: undefined,
    });
    expect(r.songNo).toBeNull();
    expect(r.songTitle).toBeNull();
    expect(r.songSinger).toBeNull();
    expect(r.songBrand).toBeNull();
    expect(r.lyricsNote).toBeNull();
    expect(r.extraInfo).toBeNull();
  });

  it('field shape matches Spring serialization keys exactly', () => {
    const r = PlaylistSongResponse.from(base);
    expect(Object.keys(r).sort()).toEqual(
      [
        'addedAt',
        'extraInfo',
        'id',
        'lyricsNote',
        'songBrand',
        'songId',
        'songNo',
        'songSinger',
        'songTitle',
        'sortOrder',
      ].sort(),
    );
  });
});
