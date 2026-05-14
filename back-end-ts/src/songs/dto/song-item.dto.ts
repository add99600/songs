/**
 * 검색/조회 응답으로 프론트에 노출되는 노래 항목.
 * Spring `Song` 엔티티 직렬화 결과와 동일한 필드를 보장한다.
 *
 * 주의: Mongoose `_id` → `id`(string)로 변환되어야 한다 (Spring `@Id String id` 호환).
 */
export interface SongItem {
  id?: string;
  no?: string;
  title?: string;
  singer?: string;
  brand?: string;
  nationType?: string;
  releaseDate?: string;
}
