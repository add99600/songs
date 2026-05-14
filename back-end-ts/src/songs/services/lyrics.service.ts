import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cache } from 'cache-manager';
import { LyricsResponse } from '../dto/lyrics-response.dto';
import { BugsLyricsProvider } from '../lyrics/bugs-lyrics.provider';

/**
 * 가사 조회 서비스. 캐시 키는 songNo + brand + title + singer 조합.
 * Spring `LyricsService`의 캐시 키 설계와 동등 — 동일 songNo+brand여도
 * 다른 title/singer 호출 시 결과가 섞이지 않도록 보장.
 *
 * 빈 결과(lyrics === '')는 캐시하지 않는다.
 */
@Injectable()
export class LyricsService {
  private static readonly CACHE_PREFIX = 'lyrics:';
  private static readonly TTL_MS = 24 * 60 * 60 * 1000; // 24시간

  private readonly logger = new Logger(LyricsService.name);

  constructor(
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
    private readonly provider: BugsLyricsProvider,
  ) {}

  async getLyrics(
    songNo: string,
    brand: string,
    title?: string,
    singer?: string,
  ): Promise<LyricsResponse> {
    const cacheKey = `${LyricsService.CACHE_PREFIX}${songNo}:${brand}:${title ?? ''}:${singer ?? ''}`;
    const cached = await this.cache.get<LyricsResponse>(cacheKey);
    if (cached) return cached;

    this.logger.log(
      `가사 조회 (캐시 미스): songNo=${songNo}, brand=${brand}, title=${title}, singer=${singer}`,
    );

    const lyrics = await this.provider.fetchLyrics(songNo, brand, title, singer);
    if (!lyrics || !lyrics.trim()) {
      return LyricsResponse.empty(songNo, brand);
    }

    const response = LyricsResponse.of(songNo, brand, lyrics, 'external');
    await this.cache.set(cacheKey, response, LyricsService.TTL_MS);
    return response;
  }
}
