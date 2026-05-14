import { CookieOptions, Response } from 'express';

/**
 * Spring `OAuth2SuccessHandler`의 ResponseCookie 옵션과 1:1 일치하는 쿠키 설정 유틸.
 *
 * - 이름: auth_token
 * - path: /
 * - maxAge: 7d
 * - httpOnly: true
 * - secure: true
 * - sameSite: 'lax'
 */
export const AUTH_COOKIE_NAME = 'auth_token';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function authCookieOptions(): CookieOptions {
  return {
    path: '/',
    maxAge: SEVEN_DAYS_MS,
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
  };
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, authCookieOptions());
}

export function clearAuthCookie(res: Response): void {
  res.cookie(AUTH_COOKIE_NAME, '', { ...authCookieOptions(), maxAge: 0 });
}
