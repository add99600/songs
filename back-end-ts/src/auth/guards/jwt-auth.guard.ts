import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * JWT 인증 가드. JwtStrategy가 토큰을 검증하고 req.user에 { userId } 주입.
 * 사용 예: `@UseGuards(JwtAuthGuard)` on a controller method.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
