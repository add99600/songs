import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';

/**
 * Spring `Playlist` 엔티티와 동일 스키마. 테이블 playlists, owner_id FK.
 */
@Entity({ name: 'playlists' })
export class Playlist {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @ManyToOne(() => User, { nullable: false, eager: false })
  @JoinColumn({ name: 'owner_id', foreignKeyConstraintName: 'fk_playlists_owner_id' })
  owner!: User;

  /** FK 컬럼을 직접 접근하기 위한 미러 (TypeORM은 ManyToOne 외에 별도 column 정의 필요) */
  @Column({ name: 'owner_id', type: 'bigint' })
  ownerId!: string;

  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description?: string | null;

  @Column({ name: 'is_public', type: 'boolean', default: false })
  isPublic!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
