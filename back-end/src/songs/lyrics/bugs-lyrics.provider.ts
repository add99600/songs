import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import * as cheerio from 'cheerio';

/**
 * Bugs Music 가사 스크래핑 제공자. cheerio로 안전하게 HTML을 파싱한다.
 *
 * Spring `BugsLyricsProvider`(Jsoup 버전)와 동일한 흐름:
 * 1. /search/track?q={singer}+{title} 페이지 조회
 * 2. /track/{id} 링크에서 첫 번째 트랙 ID 추출
 * 3. /track/{id} 페이지에서 <xmp> 또는 #lyricsContainer 추출
 * 4. <br>을 \n으로 변환 후 텍스트만 남김
 */
@Injectable()
export class BugsLyricsProvider {
  private static readonly USER_AGENT =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  private static readonly CONNECT_TIMEOUT_MS = 5_000;
  private static readonly READ_TIMEOUT_MS = 10_000;
  private static readonly TRACK_ID_PATTERN = /\/track\/(\d+)/;

  private readonly logger = new Logger(BugsLyricsProvider.name);
  private readonly http: AxiosInstance;

  constructor() {
    this.http = axios.create({
      baseURL: 'https://music.bugs.co.kr',
      timeout: BugsLyricsProvider.READ_TIMEOUT_MS,
      headers: { 'User-Agent': BugsLyricsProvider.USER_AGENT },
    });
  }

  async fetchLyrics(
    _songNo: string,
    _brand: string,
    title: string | undefined,
    singer: string | undefined,
  ): Promise<string | null> {
    if (!title || !singer || !title.trim() || !singer.trim()) {
      return null;
    }

    try {
      const query = `${singer} ${title}`;
      const searchHtml = await this.get('/search/track', { q: query });
      if (!searchHtml) return null;

      const trackId = this.extractTrackId(searchHtml);
      if (!trackId) {
        this.logger.debug(`Bugs 검색 결과에서 트랙 ID를 찾을 수 없음: query=${query}`);
        return null;
      }

      const trackHtml = await this.get(`/track/${trackId}`);
      if (!trackHtml) return null;

      const lyrics = this.extractLyrics(trackHtml);
      if (lyrics && lyrics.trim()) {
        this.logger.log(`Bugs Music 가사 조회 성공: title=${title}, singer=${singer}`);
        return lyrics;
      }

      this.logger.debug(`Bugs 트랙 페이지에서 가사를 찾을 수 없음: trackId=${trackId}`);
      return null;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      this.logger.warn(
        `Bugs Music 가사 조회 실패: title=${title}, singer=${singer}, error=${message}`,
      );
      return null;
    }
  }

  private async get(path: string, params?: Record<string, string>): Promise<string | null> {
    const { data } = await this.http.get<string>(path, {
      params,
      responseType: 'text',
      signal: AbortSignal.timeout(
        BugsLyricsProvider.CONNECT_TIMEOUT_MS + BugsLyricsProvider.READ_TIMEOUT_MS,
      ),
    });
    return typeof data === 'string' && data.length > 0 ? data : null;
  }

  /** 검색 결과에서 첫 /track/{id} 링크의 ID 추출 */
  extractTrackId(html: string): string | null {
    const $ = cheerio.load(html);
    const anchors = $('a[href*="/track/"]');
    for (const a of anchors.toArray()) {
      const href = $(a).attr('href');
      if (!href) continue;
      const m = BugsLyricsProvider.TRACK_ID_PATTERN.exec(href);
      if (m) return m[1] ?? null;
    }
    return null;
  }

  /** xmp 우선, lyricsContainer 폴백 — <br>을 줄바꿈으로 보존 */
  extractLyrics(html: string): string | null {
    const $ = cheerio.load(html);

    const xmp = $('xmp').first();
    if (xmp.length > 0) {
      return this.cleanLyricsHtml(xmp.html() ?? '');
    }

    const container = $('[id*="lyricsContainer"], .lyricsContainer, #lyricsContainer').first();
    if (container.length > 0) {
      return this.cleanLyricsHtml(container.html() ?? '');
    }

    return null;
  }

  /** <br>을 \n으로 치환 후 HTML 태그 제거 + 엔티티 디코드 */
  cleanLyricsHtml(html: string): string {
    if (!html) return '';
    const withNewlines = html.replace(/<br\s*\/?>/gi, '\n');
    // cheerio.load wraps the input — extract text node only
    const $ = cheerio.load(`<div>${withNewlines}</div>`);
    return ($('div').first().text() ?? '').trim();
  }
}
