import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

/**
 * 현재 인증된 사용자의 userId를 컨트롤러 파라미터에 주입.
 * Spring `Authentication.getPrincipal()` 캐스팅 패턴을 단일 위치로 통합.
 *
 * 사용 예:
 *   @Get('me')
 *   me(@CurrentUserId() userId: number) { ... }
 */
export const CurrentUserId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): number => {
    const req = ctx.switchToHttp().getRequest<Request & { user?: { userId?: number } }>();
    const userId = req.user?.userId;
    if (typeof userId !== 'number' || !Number.isFinite(userId)) {
      throw new Error('CurrentUserId: req.user.userId가 없습니다. JwtAuthGuard 적용 여부 확인.');
    }
    return userId;
  },
);
