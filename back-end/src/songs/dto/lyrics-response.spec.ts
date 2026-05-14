import { LyricsResponse } from './lyrics-response.dto';

describe('LyricsResponse (Spring parity)', () => {
  it('empty() returns {lyrics: "", source: "none"} with given songNo+brand', () => {
    const r = LyricsResponse.empty('12345', 'tj');
    expect(r).toEqual({ songNo: '12345', brand: 'tj', lyrics: '', source: 'none' });
  });

  it('of() returns provided values', () => {
    const r = LyricsResponse.of('1', 'ky', 'la la la', 'external');
    expect(r).toEqual({ songNo: '1', brand: 'ky', lyrics: 'la la la', source: 'external' });
  });

  it('field shape matches Spring serialization keys exactly', () => {
    const r = LyricsResponse.empty('x', 'y');
    expect(Object.keys(r).sort()).toEqual(['brand', 'lyrics', 'songNo', 'source']);
  });
});
