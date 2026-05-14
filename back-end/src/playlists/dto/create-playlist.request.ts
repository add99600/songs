import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Spring `CreatePlaylistRequest` 동등 (@NotBlank + @Size(max=100)).
 */
export class CreatePlaylistRequest {
  @IsString()
  @MinLength(1, { message: '플레이리스트 이름은 필수입니다.' })
  @MaxLength(100, { message: '플레이리스트 이름은 100자 이내여야 합니다.' })
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean = false;
}
