import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

/**
 * 가사 조회 요청 DTO. POST body로 받아 title/singer가 access log에 노출되지 않도록 한다.
 * Spring `LyricsRequest`와 동일한 필드/검증 규칙.
 */
export class LyricsRequestDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{1,30}$/, {
    message: 'songNo는 영숫자/하이픈/언더스코어만 허용됩니다',
  })
  songNo!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  brand?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  singer?: string;
}
