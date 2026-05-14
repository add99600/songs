import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Playlist } from './playlist.entity';

/**
 * Spring `PlaylistSong` 엔티티와 동일.
 * (playlist_id, song_id) unique 제약 — uq_playlist_songs.
 */
@Entity({ name: 'playlist_songs' })
@Index('uq_playlist_songs', ['playlistId', 'songId'], { unique: true })
export class PlaylistSong {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @ManyToOne(() => Playlist, { nullable: false, eager: false })
  @JoinColumn({
    name: 'playlist_id',
    foreignKeyConstraintName: 'fk_playlist_songs_playlist_id',
  })
  playlist!: Playlist;

  @Column({ name: 'playlist_id', type: 'bigint' })
  playlistId!: string;

  @Column({ name: 'song_id', type: 'varchar', length: 200 })
  songId!: string;

  @Column({ name: 'song_no', type: 'varchar', length: 20, nullable: true })
  songNo?: string | null;

  @Column({ name: 'song_title', type: 'varchar', length: 200, nullable: true })
  songTitle?: string | null;

  @Column({ name: 'song_singer', type: 'varchar', length: 200, nullable: true })
  songSinger?: string | null;

  @Column({ name: 'song_brand', type: 'varchar', length: 10, nullable: true })
  songBrand?: string | null;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @Column({ name: 'lyrics_note', type: 'text', nullable: true })
  lyricsNote?: string | null;

  @Column({ name: 'extra_info', type: 'text', nullable: true })
  extraInfo?: string | null;

  @CreateDateColumn({ name: 'added_at', type: 'timestamptz' })
  addedAt!: Date;
}
