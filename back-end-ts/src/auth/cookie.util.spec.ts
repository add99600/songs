import { Response } from 'express';
import { AUTH_COOKIE_NAME, authCookieOptions, clearAuthCookie, setAuthCookie } from './cookie.util';

describe('authCookieOptions (Spring ResponseCookie parity)', () => {
  it('matches Spring OAuth2SuccessHandler cookie spec exactly', () => {
    const opts = authCookieOptions();
    expect(opts.path).toBe('/');
    expect(opts.maxAge).toBe(7 * 24 * 60 * 60 * 1000); // 7d in ms
    expect(opts.httpOnly).toBe(true);
    expect(opts.secure).toBe(true);
    expect(opts.sameSite).toBe('lax');
  });

  it('cookie name is auth_token', () => {
    expect(AUTH_COOKIE_NAME).toBe('auth_token');
  });
});

describe('setAuthCookie / clearAuthCookie', () => {
  const makeRes = (): Response => {
    return { cookie: jest.fn() } as unknown as Response;
  };

  it('setAuthCookie sets value with proper options', () => {
    const res = makeRes();
    setAuthCookie(res, 'tok-123');
    expect(res.cookie).toHaveBeenCalledWith(
      'auth_token',
      'tok-123',
      expect.objectContaining({
        path: '/',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
      }),
    );
  });

  it('clearAuthCookie sets empty value with maxAge=0', () => {
    const res = makeRes();
    clearAuthCookie(res);
    expect(res.cookie).toHaveBeenCalledWith(
      'auth_token',
      '',
      expect.objectContaining({ maxAge: 0, path: '/' }),
    );
  });
});
