import { ConfigService } from '@nestjs/config';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { JwtUtil } from './jwt.util';

function createJwtUtil(secret: string): JwtUtil {
  const fakeConfig = { get: (key: string) => (key === 'JWT_SECRET' ? secret : undefined) };
  return new JwtUtil(fakeConfig as unknown as ConfigService);
}

describe('JwtUtil', () => {
  describe('deriveAlgorithm (jjwt Keys.hmacShaKeyFor parity)', () => {
    it('selects HS256 for 32-byte secret', () => {
      expect(JwtUtil.deriveAlgorithm(32)).toBe('HS256');
    });

    it('selects HS384 for 48-byte secret', () => {
      expect(JwtUtil.deriveAlgorithm(48)).toBe('HS384');
    });

    it('selects HS512 for 64+ byte secret', () => {
      expect(JwtUtil.deriveAlgorithm(64)).toBe('HS512');
      expect(JwtUtil.deriveAlgorithm(100)).toBe('HS512');
    });

    it('throws for < 32 bytes', () => {
      expect(() => JwtUtil.deriveAlgorithm(31)).toThrow(/at least 32 bytes/);
    });
  });

  describe('Spring local-dev secret (45 bytes → HS256)', () => {
    const SPRING_LOCAL_SECRET = 'local-dev-jwt-secret-key-change-in-production';

    it('selects HS256 (45-byte ASCII secret matches Spring jjwt behavior)', () => {
      const byteLen = Buffer.from(SPRING_LOCAL_SECRET, 'utf-8').length;
      expect(byteLen).toBe(45);
      expect(byteLen).toBeGreaterThanOrEqual(32);
      expect(byteLen).toBeLessThan(48);
      expect(JwtUtil.deriveAlgorithm(byteLen)).toBe('HS256');
    });

    it('round-trips a token: generate → validate → getUserId', () => {
      const util = createJwtUtil(SPRING_LOCAL_SECRET);
      const token = util.generateToken(12345);
      expect(util.validateToken(token)).toBe(true);
      expect(util.getUserId(token)).toBe(12345);
    });

    it('decoded payload has sub/iat/exp claims (matching Spring jjwt format)', () => {
      const util = createJwtUtil(SPRING_LOCAL_SECRET);
      const token = util.generateToken(42);
      const decoded = jwt.decode(token) as Record<string, unknown>;
      expect(decoded.sub).toBe('42');
      expect(decoded.iat).toEqual(expect.any(Number));
      expect(decoded.exp).toEqual(expect.any(Number));
      expect((decoded.exp as number) - (decoded.iat as number)).toBe(7 * 24 * 60 * 60);
    });

    it('rejects tampered token', () => {
      const util = createJwtUtil(SPRING_LOCAL_SECRET);
      const token = util.generateToken(42);
      const tampered = token.slice(0, -2) + 'aa';
      expect(util.validateToken(tampered)).toBe(false);
    });

    it('rejects token signed with different secret', () => {
      const utilA = createJwtUtil(SPRING_LOCAL_SECRET);
      const utilB = createJwtUtil(SPRING_LOCAL_SECRET + 'different-suffix-padding-x');
      const token = utilA.generateToken(42);
      expect(utilB.validateToken(token)).toBe(false);
    });
  });

  describe('cross-compat with simulated Spring jjwt tokens', () => {
    // Spring jjwt 0.12.6 produces tokens with these properties:
    // - header: { alg: 'HS384' or matching, typ: 'JWT' }
    // - claims: { sub: '<userId>', iat: <unix>, exp: <unix> }
    // We simulate this by signing with `jsonwebtoken` using same algorithm + subject.

    const SECRET = 'local-dev-jwt-secret-key-change-in-production';

    it('NestJS validates a token "produced by Spring" (signed with same secret + HS256 + sub claim)', () => {
      const util = createJwtUtil(SECRET);
      // Simulate Spring jjwt-issued token: 45-byte secret → HS256
      const springStyleToken = jwt.sign({}, SECRET, {
        algorithm: 'HS256',
        subject: '999',
        expiresIn: 7 * 24 * 60 * 60,
      });

      expect(util.validateToken(springStyleToken)).toBe(true);
      expect(util.getUserId(springStyleToken)).toBe(999);
    });

    it('Spring would validate a NestJS-issued token (same algorithm, same claim structure)', () => {
      // We can't run jjwt here, but we verify the token shape:
      const util = createJwtUtil(SECRET);
      const token = util.generateToken(7);
      const decoded = jwt.decode(token, { complete: true });
      expect(decoded).toBeTruthy();
      expect(decoded?.header.alg).toBe('HS256');
      expect(decoded?.header.typ).toBe('JWT');
      expect((decoded?.payload as JwtPayload).sub).toBe('7');
    });
  });
});
