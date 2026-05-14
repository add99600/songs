/**
 * api.manana.kr 응답 노래 항목.
 * Spring `MananaSongResponse`와 1:1 매칭.
 */
export interface MananaSong {
  brand?: string;
  no?: string;
  title?: string;
  singer?: string;
  composer?: string;
  lyricist?: string;
  release?: string;
}
