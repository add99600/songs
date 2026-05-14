import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Request } from 'express';
import { ExtractJwt, Strategy, StrategyOptionsWithoutRequest } from 'passport-jwt';
import { JwtUtil } from '../jwt.util';

/**
 * Spring `JwtAuthFilter`와 동일한 토큰 추출 우선순위:
 * 1. Authorization: Bearer <token>
 * 2. auth_token 쿠키
 *
 * 알고리즘은 JwtUtil이 시크릿 길이로 자동 결정한 값을 그대로 사용해 호환성 보장.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService, jwtUtil: JwtUtil) {
    const secret = config.get<string>('JWT_SECRET');
    if (!secret) {
      throw new Error('JWT_SECRET is required');
    }

    const options: StrategyOptionsWithoutRequest = {
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req: Request) => req?.cookies?.auth_token ?? null,
      ]),
      ignoreExpiration: false,
      secretOrKey: secret,
      algorithms: [jwtUtil.algorithm],
    };

    super(options);
  }

  /**
   * passport-jwt가 토큰 검증 성공 시 호출. 반환값이 req.user에 주입된다.
   * Spring처럼 userId(Long)를 그대로 노출.
   */
  validate(payload: { sub?: string }): { userId: number } {
    if (!payload?.sub) {
      throw new UnauthorizedException('Invalid JWT: missing subject');
    }
    const userId = Number(payload.sub);
    if (!Number.isFinite(userId)) {
      throw new UnauthorizedException(`Invalid JWT subject: ${payload.sub}`);
    }
    return { userId };
  }
}
