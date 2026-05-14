/**
 * Spring `LyricsResponse` 응답 포맷 호환.
 * - 가사 미발견 시 `empty()`: lyrics = '', source = 'none'
 * - 발견 시 `of()`: lyrics = 추출 결과, source = 'external'(가사 출처 라벨)
 */
export class LyricsResponse {
  songNo!: string;
  brand!: string;
  lyrics!: string;
  source!: string;

  static empty(songNo: string, brand: string): LyricsResponse {
    const r = new LyricsResponse();
    r.songNo = songNo;
    r.brand = brand;
    r.lyrics = '';
    r.source = 'none';
    return r;
  }

  static of(songNo: string, brand: string, lyrics: string, source: string): LyricsResponse {
    const r = new LyricsResponse();
    r.songNo = songNo;
    r.brand = brand;
    r.lyrics = lyrics;
    r.source = source;
    return r;
  }
}
