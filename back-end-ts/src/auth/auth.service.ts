import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';

/**
 * Google OAuth 사용자 정보로 신규/기존 사용자를 upsert한다.
 * Spring `CustomOAuth2UserService.loadUser`와 동일한 로직:
 * - (oauth_provider, oauth_subject)로 기존 사용자 조회
 * - 없으면 신규 생성, 있으면 nickname/profileImage 변경 감지 시 업데이트
 */
export interface GoogleProfile {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
}

@Injectable()
export class AuthService {
  private static readonly OAUTH_PROVIDER = 'google';

  private readonly logger = new Logger(AuthService.name);

  constructor(@InjectRepository(User) private readonly userRepo: Repository<User>) {}

  async upsertGoogleUser(profile: GoogleProfile): Promise<User> {
    const existing = await this.userRepo.findOne({
      where: {
        oauthProvider: AuthService.OAUTH_PROVIDER,
        oauthSubject: profile.sub,
      },
    });

    if (!existing) {
      const newUser = this.userRepo.create({
        oauthProvider: AuthService.OAUTH_PROVIDER,
        oauthSubject: profile.sub,
        email: profile.email,
        nickname: profile.name ?? profile.email,
        profileImageUrl: profile.picture ?? null,
      });
      const saved = await this.userRepo.save(newUser);
      this.logger.log(`신규 사용자 등록: id=${saved.id}, email=${saved.email}`);
      return saved;
    }

    let dirty = false;
    if (profile.name && profile.name !== existing.nickname) {
      existing.nickname = profile.name;
      dirty = true;
    }
    if (profile.picture && profile.picture !== existing.profileImageUrl) {
      existing.profileImageUrl = profile.picture;
      dirty = true;
    }
    if (dirty) {
      await this.userRepo.save(existing);
    }
    return existing;
  }

  async findById(userId: number | string): Promise<User> {
    const user = await this.userRepo.findOne({ where: { id: String(userId) } });
    if (!user) {
      throw new NotFoundException(`사용자를 찾을 수 없습니다. id=${userId}`);
    }
    return user;
  }
}
