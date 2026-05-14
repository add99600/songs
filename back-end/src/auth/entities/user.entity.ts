import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Spring `User` JPA 엔티티와 동일 스키마 매핑.
 * - 테이블명: users
 * - id: BIGINT IDENTITY
 * - oauth_provider, oauth_subject: 복합 unique (uq_users_provider_subject)
 * - email: unique (uq_users_email)
 * - profile_image_url: TEXT
 * - created_at, updated_at: TIMESTAMPTZ
 *
 * TypeORM `synchronize: false` 환경 가정 — 기존 스키마를 그대로 재사용.
 */
@Entity({ name: 'users' })
@Index('uq_users_provider_subject', ['oauthProvider', 'oauthSubject'], { unique: true })
@Index('uq_users_email', ['email'], { unique: true })
export class User {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string; // TypeORM bigint → string by default; we'll convert to number where needed

  @Column({ name: 'oauth_provider', type: 'varchar', length: 20 })
  oauthProvider!: string;

  @Column({ name: 'oauth_subject', type: 'varchar', length: 255 })
  oauthSubject!: string;

  @Column({ type: 'varchar', length: 255 })
  email!: string;

  @Column({ type: 'varchar', length: 100 })
  nickname!: string;

  @Column({ name: 'profile_image_url', type: 'text', nullable: true })
  profileImageUrl?: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
