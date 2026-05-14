import { Playlist } from '../entities/playlist.entity';

/**
 * Spring `PlaylistResponse` 직렬화와 동일한 필드:
 * id, name, description, isPublic, createdAt (ISO 문자열로 직렬화됨)
 */
export class PlaylistResponse {
  id!: number;
  name!: string;
  description?: string | null;
  isPublic!: boolean;
  createdAt!: string;

  static from(p: Playlist): PlaylistResponse {
    const r = new PlaylistResponse();
    r.id = Number(p.id);
    r.name = p.name;
    r.description = p.description ?? null;
    r.isPublic = p.isPublic;
    r.createdAt = p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt);
    return r;
  }
}
