import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Google OAuth2 가드. 인증 시작 엔드포인트와 콜백 엔드포인트 모두에 적용.
 * - 시작: Google 인가 페이지로 자동 redirect
 * - 콜백: code → token 교환 → strategy.validate() 호출 → req.user 주입
 */
@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {}
