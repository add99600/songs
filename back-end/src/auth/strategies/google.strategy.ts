import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy, VerifyCallback } from 'passport-google-oauth20';
import { AuthService } from '../auth.service';

/**
 * Google OAuth2 인증 전략. Spring `CustomOAuth2UserService`와 동일한
 * 신규/기존 사용자 upsert 로직을 AuthService에 위임한다.
 *
 * 콜백 URL은 Spring 기본값과 동일: /login/oauth2/code/google
 */
@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(
    config: ConfigService,
    private readonly authService: AuthService,
  ) {
    const clientID = config.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret = config.get<string>('GOOGLE_CLIENT_SECRET');
    const callbackURL =
      config.get<string>('GOOGLE_CALLBACK_URL') ?? 'http://localhost:8081/login/oauth2/code/google';

    if (!clientID || !clientSecret) {
      throw new Error('GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are required');
    }

    super({
      clientID,
      clientSecret,
      callbackURL,
      scope: ['email', 'profile'],
    });
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): Promise<void> {
    try {
      const email = profile.emails?.[0]?.value;
      if (!email) {
        return done(new UnauthorizedException('Google profile missing email'));
      }

      const user = await this.authService.upsertGoogleUser({
        sub: profile.id,
        email,
        name: profile.displayName,
        picture: profile.photos?.[0]?.value,
      });

      // 콜백 컨트롤러에서 user.id로 JWT 발급 → req.user에 노출
      done(null, { userId: Number(user.id), email: user.email });
    } catch (e) {
      done(e as Error);
    }
  }
}
