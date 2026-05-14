import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

/**
 * Spring `org.example.backendspring.song.entity.Song`과 동일 컬렉션·필드.
 * 컬렉션 이름이 한국어 노래방 데이터인 `tj_songs`로 고정되어 있어 그대로 유지.
 */
@Schema({ collection: 'tj_songs', id: true, versionKey: false })
export class Song {
  @Prop()
  no?: string;

  @Prop()
  title?: string;

  @Prop()
  singer?: string;

  @Prop()
  brand?: string;

  @Prop()
  nationType?: string;

  @Prop()
  releaseDate?: string;
}

export type SongDocument = HydratedDocument<Song>;
export const SongSchema = SchemaFactory.createForClass(Song);
