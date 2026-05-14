import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import jwt, { Algorithm, JwtPayload } from 'jsonwebtoken';

/**
 * Spring JwtUtil(jjwt 0.12.6)과 양방향 호환되는 JWT 발급/검증 유틸.
 *
 * 호환성 보장 포인트:
 * - 알고리즘: 시크릿 바이트 길이로 자동 선택(jjwt의 Keys.hmacShaKeyFor 동작 모사)
 *   - >= 64 bytes → HS512
 *   - >= 48 bytes → HS384
 *   - >= 32 bytes → HS256
 * - 클레임: sub = userId(String), iat, exp (7d)
 * - 만료: 7일 = 604800 sec
 */
@Injectable()
export class JwtUtil {
  private static readonly EXPIRATION_SEC = 7 * 24 * 60 * 60;

  private readonly secret: Buffer;
  private readonly algorithm: Algorithm;

  constructor(config: ConfigService) {
    const secret = config.get<string>('JWT_SECRET');
    if (!secret) {
      throw new Error('JWT_SECRET is required');
    }
    this.secret = Buffer.from(secret, 'utf-8');
    this.algorithm = JwtUtil.deriveAlgorithm(this.secret.length);
  }

  /**
   * jjwt의 Keys.hmacShaKeyFor와 동일한 규칙으로 알고리즘 결정.
   */
  static deriveAlgorithm(byteLength: number): Algorithm {
    if (byteLength >= 64) return 'HS512';
    if (byteLength >= 48) return 'HS384';
    if (byteLength >= 32) return 'HS256';
    throw new Error(
      `JWT_SECRET must be at least 32 bytes for HS256 (got ${byteLength}). ` +
        'Use 48+ for HS384 or 64+ for HS512.',
    );
  }

  generateToken(userId: number | string | bigint): string {
    return jwt.sign({}, this.secret, {
      algorithm: this.algorithm,
      subject: String(userId),
      expiresIn: JwtUtil.EXPIRATION_SEC,
    });
  }

  /**
   * 유효성 검증. 실패 시 false. 만료/서명 오류 등 모든 예외 흡수.
   */
  validateToken(token: string): boolean {
    try {
      this.parseClaims(token);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 토큰에서 userId를 추출. 검증 실패 시 throw.
   */
  getUserId(token: string): number {
    const claims = this.parseClaims(token);
    if (!claims.sub) {
      throw new Error('JWT subject (userId) is missing');
    }
    const parsed = Number(claims.sub);
    if (!Number.isFinite(parsed)) {
      throw new Error(`Invalid userId in JWT subject: ${claims.sub}`);
    }
    return parsed;
  }

  private parseClaims(token: string): JwtPayload {
    const decoded = jwt.verify(token, this.secret, {
      algorithms: [this.algorithm],
    });
    if (typeof decoded === 'string') {
      throw new Error('Unexpected string payload in JWT');
    }
    return decoded;
  }
}
