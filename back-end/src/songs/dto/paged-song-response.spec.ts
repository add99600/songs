import { PagedSongResponse } from './paged-song-response.dto';
import { SongItem } from './song-item.dto';

describe('PagedSongResponse.of (Spring parity)', () => {
  const makeSongs = (n: number): SongItem[] =>
    Array.from({ length: n }, (_, i) => ({ no: String(i), title: `t${i}`, singer: `s${i}` }));

  it('returns first page when items > size', () => {
    const all = makeSongs(25);
    const r = PagedSongResponse.of(all, 0, 10);
    expect(r.content).toHaveLength(10);
    expect(r.content[0].no).toBe('0');
    expect(r.page).toBe(0);
    expect(r.size).toBe(10);
    expect(r.totalElements).toBe(25);
    expect(r.totalPages).toBe(3); // Math.ceil(25/10)
  });

  it('returns middle page slice', () => {
    const all = makeSongs(25);
    const r = PagedSongResponse.of(all, 1, 10);
    expect(r.content).toHaveLength(10);
    expect(r.content[0].no).toBe('10');
    expect(r.content[9].no).toBe('19');
  });

  it('returns partial last page', () => {
    const all = makeSongs(25);
    const r = PagedSongResponse.of(all, 2, 10);
    expect(r.content).toHaveLength(5);
    expect(r.content[0].no).toBe('20');
    expect(r.content[4].no).toBe('24');
  });

  it('returns empty slice for page beyond total', () => {
    const all = makeSongs(5);
    const r = PagedSongResponse.of(all, 99, 10);
    expect(r.content).toHaveLength(0);
    expect(r.totalElements).toBe(5);
    expect(r.totalPages).toBe(1);
  });

  it('empty input results in totalPages=0 not NaN/Infinity', () => {
    const r = PagedSongResponse.of([], 0, 10);
    expect(r.content).toHaveLength(0);
    expect(r.totalElements).toBe(0);
    expect(r.totalPages).toBe(0);
  });

  it('response has Spring-compatible field shape', () => {
    const r = PagedSongResponse.of(makeSongs(1), 0, 10);
    expect(Object.keys(r).sort()).toEqual(
      ['content', 'page', 'size', 'totalElements', 'totalPages'].sort(),
    );
  });
});
