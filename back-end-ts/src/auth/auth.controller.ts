import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { clearAuthCookie, setAuthCookie } from './cookie.util';
import { CurrentUserId } from './decorators/current-user.decorator';
import { UserResponse } from './dto/user-response.dto';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { JwtUtil } from './jwt.util';

/**
 * Spring AuthController + OAuth2SuccessHandler 통합 컨트롤러.
 *
 * 엔드포인트 매핑(Spring 동등):
 * - GET   /oauth2/authorization/google   → Google 인가 페이지로 redirect (GoogleAuthGuard)
 * - GET   /login/oauth2/code/google      → 콜백, JWT 발급 + 쿠키 + redirect (GoogleAuthGuard)
 * - POST  /api/auth/logout               → auth_token 쿠키 만료
 * - GET   /api/auth/me                   → 현재 사용자 정보 (JwtAuthGuard)
 */
@Controller()
export class AuthController {
  private readonly frontendRedirectUri: string;

  constructor(
    private readonly authService: AuthService,
    private readonly jwtUtil: JwtUtil,
    config: ConfigService,
  ) {
    this.frontendRedirectUri =
      config.get<string>('OAUTH2_REDIRECT_URI') ?? 'http://localhost:5200';
  }

  // ─── OAuth2 흐름 ──────────────────────────────────────────────────────

  /** Google 인가 페이지로 redirect — guard가 자동 처리. */
  @Get('oauth2/authorization/google')
  @UseGuards(GoogleAuthGuard)
  startGoogleAuth(): void {
    // Guard가 redirect 수행
  }

  /** Google에서 콜백. req.user에 strategy.validate 결과({userId, email})가 들어있음. */
  @Get('login/oauth2/code/google')
  @UseGuards(GoogleAuthGuard)
  googleCallback(
    @Req() req: Request & { user?: { userId?: number } },
    @Res() res: Response,
  ): void {
    const userId = req.user?.userId;
    if (typeof userId !== 'number') {
      return res.redirect(`${this.frontendRedirectUri}/login?error=auth_failed`);
    }

    const token = this.jwtUtil.generateToken(userId);
    setAuthCookie(res, token);
    res.redirect(`${this.frontendRedirectUri}/oauth2/callback`);
  }

  // ─── /api/auth ───────────────────────────────────────────────────────

  @Post('api/auth/logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res() res: Response): void {
    clearAuthCookie(res);
    res.status(HttpStatus.OK).send();
  }

  @Get('api/auth/me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUserId() userId: number): Promise<UserResponse> {
    const user = await this.authService.findById(userId);
    return UserResponse.from(user);
  }
}
