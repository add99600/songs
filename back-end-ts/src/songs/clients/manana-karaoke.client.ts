import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { MananaSong } from '../dto/manana-song.dto';

/**
 * api.manana.kr 노래방 API 클라이언트.
 *
 * Spring `MananaKaraokeClient`와 동일한 엔드포인트/타임아웃을 가진다.
 * - /karaoke/song/{title}/{brand}.json
 * - /karaoke/singer/{singer}/{brand}.json
 * - /karaoke/{brand}.json
 *
 * 실패 시 빈 배열 반환 (Spring 동작과 동일). 4xx/5xx/네트워크 예외 모두 흡수.
 */
@Injectable()
export class MananaKaraokeClient {
  private static readonly CONNECT_TIMEOUT_MS = 5_000;
  private static readonly READ_TIMEOUT_MS = 10_000;

  private readonly logger = new Logger(MananaKaraokeClient.name);
  private readonly http: AxiosInstance;
  private readonly defaultBrand: string;

  constructor(config: ConfigService) {
    const baseURL = config.get<string>('MANANA_API_URL') ?? 'https://api.manana.kr';
    this.defaultBrand = config.get<string>('MANANA_DEFAULT_BRAND') ?? 'tj';

    this.http = axios.create({
      baseURL,
      // axios는 read timeout만 직접 지원. connect timeout은 signal로 별도 적용.
      timeout: MananaKaraokeClient.READ_TIMEOUT_MS,
      headers: { Accept: 'application/json' },
    });
  }

  searchByTitle(title: string, brand: string = this.defaultBrand): Promise<MananaSong[]> {
    const uri = `/karaoke/song/${encodeURIComponent(title)}/${brand}.json`;
    return this.fetch(uri);
  }

  searchBySinger(singer: string, brand: string = this.defaultBrand): Promise<MananaSong[]> {
    const uri = `/karaoke/singer/${encodeURIComponent(singer)}/${brand}.json`;
    return this.fetch(uri);
  }

  getLatestSongs(brand: string = this.defaultBrand): Promise<MananaSong[]> {
    return this.fetch(`/karaoke/${brand}.json`);
  }

  private async fetch(uri: string): Promise<MananaSong[]> {
    try {
      const { data } = await this.http.get<MananaSong[]>(uri, {
        signal: AbortSignal.timeout(
          MananaKaraokeClient.CONNECT_TIMEOUT_MS + MananaKaraokeClient.READ_TIMEOUT_MS,
        ),
      });
      return Array.isArray(data) ? data : [];
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      this.logger.warn(`Manana API 호출 실패: uri=${uri}, error=${message}`);
      return [];
    }
  }
}
