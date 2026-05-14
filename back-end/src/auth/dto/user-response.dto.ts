import { User } from '../entities/user.entity';

/**
 * Spring `UserResponse` 직렬화 결과와 동일한 필드 — id, email, nickname, profileImageUrl.
 * id는 Spring에서 Long이지만 JS number로 안전하게 표현 가능한 범위(IDENTITY).
 */
export class UserResponse {
  id!: number;
  email!: string;
  nickname!: string;
  profileImageUrl?: string | null;

  static from(user: User): UserResponse {
    const r = new UserResponse();
    r.id = Number(user.id);
    r.email = user.email;
    r.nickname = user.nickname;
    r.profileImageUrl = user.profileImageUrl ?? null;
    return r;
  }
}
