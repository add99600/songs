import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { LyricsRequestDto } from './dto/lyrics-request.dto';
import { LyricsResponse } from './dto/lyrics-response.dto';
import { PagedSongResponse } from './dto/paged-song-response.dto';
import { SongItem } from './dto/song-item.dto';
import { LyricsService } from './services/lyrics.service';
import { SongService } from './services/song.service';

/**
 * Spring `SongController`의 REST 계약을 100% 보존:
 * - GET    /api/songs?keyword=&page=&size=        → PagedSongResponse
 * - GET    /api/songs/external/title?keyword=     → SongItem[]
 * - GET    /api/songs/external/singer?keyword=    → SongItem[]
 * - GET    /api/songs/external/latest             → SongItem[]
 * - GET    /api/songs/:id                         → SongItem (404 if missing)
 * - POST   /api/songs/lyrics  (body LyricsRequest) → LyricsResponse
 *
 * 응답 본문 필드명/타입은 Spring 직렬화 결과와 일치한다.
 */
@Controller('api/songs')
export class SongsController {
  constructor(
    private readonly songService: SongService,
    private readonly lyricsService: LyricsService,
  ) {}

  @Get()
  async search(
    @Query('keyword') keyword: string = '',
    @Query('page') page: string = '0',
    @Query('size') size: string = '10',
  ): Promise<PagedSongResponse> {
    const safePage = Math.max(parseInt(page, 10) || 0, 0);
    const safeSize = Math.max(1, Math.min(parseInt(size, 10) || 10, 100));
    return this.songService.searchPaged(keyword, safePage, safeSize);
  }

  @Get('external/title')
  async searchExternalByTitle(@Query('keyword') keyword: string): Promise<SongItem[]> {
    return this.songService.searchFromExternalByTitle(keyword);
  }

  @Get('external/singer')
  async searchExternalBySinger(@Query('keyword') keyword: string): Promise<SongItem[]> {
    return this.songService.searchFromExternalBySinger(keyword);
  }

  @Get('external/latest')
  async getLatestFromExternal(): Promise<SongItem[]> {
    return this.songService.getLatestFromExternal();
  }

  @Post('lyrics')
  @HttpCode(HttpStatus.OK)
  async getLyrics(@Body() request: LyricsRequestDto): Promise<LyricsResponse> {
    const brand = !request.brand || request.brand.trim() === '' ? 'tj' : request.brand;
    const title = request.title ?? '';
    const singer = request.singer ?? '';
    return this.lyricsService.getLyrics(request.songNo, brand, title, singer);
  }

  // NOTE: 이 라우트는 위 정적 경로(external/*, lyrics) 뒤에 배치돼야 한다.
  @Get(':id')
  async findById(@Param('id') id: string): Promise<SongItem> {
    const song = await this.songService.findById(id);
    if (!song) throw new NotFoundException(`Song not found: ${id}`);
    return song;
  }
}
