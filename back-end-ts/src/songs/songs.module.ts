import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MananaKaraokeClient } from './clients/manana-karaoke.client';
import { BugsLyricsProvider } from './lyrics/bugs-lyrics.provider';
import { Song, SongSchema } from './schemas/song.schema';
import { LyricsService } from './services/lyrics.service';
import { SongService } from './services/song.service';
import { SongsController } from './songs.controller';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Song.name, schema: SongSchema }]),
    CacheModule.register({
      max: 1200,
      ttl: 60 * 60 * 1000, // 1시간 (search results 기본; lyrics는 service에서 24h로 override)
    }),
  ],
  controllers: [SongsController],
  providers: [SongService, LyricsService, MananaKaraokeClient, BugsLyricsProvider],
  exports: [SongService, LyricsService],
})
export class SongsModule {}
