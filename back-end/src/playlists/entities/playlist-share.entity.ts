import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { Playlist } from './playlist.entity';
import { SharePermission } from './share-permission.enum';

/**
 * Spring `PlaylistShare`와 동일. (playlist_id, shared_with_user_id) unique.
 */
@Entity({ name: 'playlist_shares' })
@Index('uq_playlist_shares', ['playlistId', 'sharedWithUserId'], { unique: true })
export class PlaylistShare {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @ManyToOne(() => Playlist, { nullable: false, eager: false })
  @JoinColumn({
    name: 'playlist_id',
    foreignKeyConstraintName: 'fk_playlist_shares_playlist_id',
  })
  playlist!: Playlist;

  @Column({ name: 'playlist_id', type: 'bigint' })
  playlistId!: string;

  @ManyToOne(() => User, { nullable: false, eager: false })
  @JoinColumn({
    name: 'shared_with_user_id',
    foreignKeyConstraintName: 'fk_playlist_shares_shared_with_user_id',
  })
  sharedWithUser!: User;

  @Column({ name: 'shared_with_user_id', type: 'bigint' })
  sharedWithUserId!: string;

  @Column({ type: 'varchar', length: 10, enum: SharePermission, default: SharePermission.READ })
  permission!: SharePermission;

  @CreateDateColumn({ name: 'shared_at', type: 'timestamptz' })
  sharedAt!: Date;
}
