import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Spring `AddSongRequest` 동등.
 * - songId, title, singer는 @NotBlank
 * - songNo, brand는 optional
 */
export class AddSongRequest {
  @IsString()
  @MinLength(1, { message: '곡 ID는 필수입니다.' })
  songId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  songNo?: string;

  @IsString()
  @MinLength(1, { message: '곡 제목은 필수입니다.' })
  @MaxLength(200)
  title!: string;

  @IsString()
  @MinLength(1, { message: '가수명은 필수입니다.' })
  @MaxLength(200)
  singer!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  brand?: string;
}
