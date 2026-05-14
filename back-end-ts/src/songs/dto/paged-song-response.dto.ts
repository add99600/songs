import { SongItem } from './song-item.dto';

/**
 * Spring `PagedSongResponse`와 동일한 필드/타입.
 * - content: 현재 페이지의 노래 배열
 * - page: 0-based 페이지 인덱스
 * - size: 페이지 당 항목 수
 * - totalElements: 전체 항목 수
 * - totalPages: 전체 페이지 수 (Math.ceil)
 */
export class PagedSongResponse {
  content!: SongItem[];
  page!: number;
  size!: number;
  totalElements!: number;
  totalPages!: number;

  static of(allResults: SongItem[], page: number, size: number): PagedSongResponse {
    const total = allResults.length;
    const totalPages = size > 0 ? Math.ceil(total / size) : 0;
    const fromIndex = Math.min(page * size, total);
    const toIndex = Math.min(fromIndex + size, total);
    const content = allResults.slice(fromIndex, toIndex);
    const r = new PagedSongResponse();
    r.content = content;
    r.page = page;
    r.size = size;
    r.totalElements = total;
    r.totalPages = totalPages;
    return r;
  }
}
