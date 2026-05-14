import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Cache } from 'cache-manager';
import { Model } from 'mongoose';
import { MananaKaraokeClient } from '../clients/manana-karaoke.client';
import { MananaSong } from '../dto/manana-song.dto';
import { PagedSongResponse } from '../dto/paged-song-response.dto';
import { SongItem } from '../dto/song-item.dto';
import { Song, SongDocument } from '../schemas/song.schema';

/**
 * 노래 검색 서비스.
 * Spring `SongService` 동작 사양:
 * - MongoDB 우선 검색(use-mongodb 토글), 결과 없으면 외부 API fallback
 * - 전체 검색 결과를 keyword 기반 캐시 (1시간 TTL)
 * - 페이징은 캐시된 전체 리스트에서 slice
 *
 * NestJS에서는 인터셉터가 아닌 cache-manager를 직접 호출하여
 * "캐시 키에 trim+toLowerCase 적용" + "self-invocation 문제 회피"를 동시 해결한다.
 */
@Injectable()
export class SongService {
  private static readonly SEARCH_CACHE_PREFIX = 'searchResults:';

  private readonly logger = new Logger(SongService.name);
  private readonly useMongodb: boolean;

  constructor(
    @InjectModel(Song.name) private readonly songModel: Model<SongDocument>,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
    private readonly mananaClient: MananaKaraokeClient,
    config: ConfigService,
  ) {
    this.useMongodb = (config.get<string>('SONG_SEARCH_USE_MONGODB') ?? 'false') === 'true';
  }

  /** 전체 검색 결과를 캐시(in-memory LRU)에 저장. */
  async searchAll(keyword: string | undefined): Promise<SongItem[]> {
    const trimmed = (keyword ?? '').trim();
    if (!trimmed) return [];

    const cacheKey = SongService.SEARCH_CACHE_PREFIX + trimmed.toLowerCase();
    const cached = await this.cache.get<SongItem[]>(cacheKey);
    if (cached) return cached;

    const result = await this.performSearch(trimmed);
    if (result.length > 0) {
      await this.cache.set(cacheKey, result);
    }
    return result;
  }

  /** 페이징된 검색 결과 반환. */
  async searchPaged(
    keyword: string | undefined,
    page: number,
    size: number,
  ): Promise<PagedSongResponse> {
    const all = await this.searchAll(keyword);
    return PagedSongResponse.of(all, page, size);
  }

  /** 외부 API 직접 호출(제목 기준). */
  async searchFromExternalByTitle(title: string | undefined): Promise<SongItem[]> {
    if (!title || !title.trim()) return [];
    const results = await this.mananaClient.searchByTitle(title.trim());
    return results.map(SongService.toSongItem);
  }

  /** 외부 API 직접 호출(가수 기준). */
  async searchFromExternalBySinger(singer: string | undefined): Promise<SongItem[]> {
    if (!singer || !singer.trim()) return [];
    const results = await this.mananaClient.searchBySinger(singer.trim());
    return results.map(SongService.toSongItem);
  }

  async getLatestFromExternal(): Promise<SongItem[]> {
    const results = await this.mananaClient.getLatestSongs();
    return results.map(SongService.toSongItem);
  }

  async findById(id: string): Promise<SongItem | null> {
    const doc = await this.songModel.findById(id).lean<SongDocument>().exec();
    return doc ? SongService.toSongItemFromDoc(doc) : null;
  }

  // -----------------------------------------------------------------
  // private
  // -----------------------------------------------------------------

  private async performSearch(keyword: string): Promise<SongItem[]> {
    if (this.useMongodb) {
      const mongoResults = await this.searchFromMongo(keyword);
      if (mongoResults.length > 0) return mongoResults;
      this.logger.log(`MongoDB 결과 없음, 외부 API로 fallback 검색: keyword=${keyword}`);
    }
    return this.searchFromExternalApi(keyword);
  }

  /** Mongo 정규식 검색. 키워드는 Pattern.quote 동등 처리로 regex injection 방지. */
  private async searchFromMongo(keyword: string): Promise<SongItem[]> {
    try {
      const escaped = escapeRegExp(keyword);
      const docs = await this.songModel
        .find({
          $or: [
            { title: { $regex: escaped, $options: 'i' } },
            { singer: { $regex: escaped, $options: 'i' } },
          ],
        })
        .lean<SongDocument[]>()
        .exec();
      return docs.map(SongService.toSongItemFromDoc);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      this.logger.warn(`MongoDB 검색 실패, 외부 API로 fallback: ${message}`);
      return [];
    }
  }

  /** 외부 API 제목 → 가수 순 fallback. */
  private async searchFromExternalApi(keyword: string): Promise<SongItem[]> {
    const byTitle = await this.mananaClient.searchByTitle(keyword);
    if (byTitle.length > 0) return byTitle.map(SongService.toSongItem);
    const bySinger = await this.mananaClient.searchBySinger(keyword);
    return bySinger.map(SongService.toSongItem);
  }

  private static toSongItem(m: MananaSong): SongItem {
    return {
      no: m.no,
      title: m.title,
      singer: m.singer,
      brand: m.brand,
      releaseDate: m.release,
    };
  }

  private static toSongItemFromDoc(doc: SongDocument | Record<string, unknown>): SongItem {
    const d = doc as Record<string, unknown>;
    return {
      id: d._id ? String(d._id) : undefined,
      no: d.no as string | undefined,
      title: d.title as string | undefined,
      singer: d.singer as string | undefined,
      brand: d.brand as string | undefined,
      nationType: d.nationType as string | undefined,
      releaseDate: d.releaseDate as string | undefined,
    };
  }
}

/** Mongo regex에 안전하게 키워드를 삽입하기 위한 이스케이프. Spring Pattern.quote와 동등 효과. */
function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
