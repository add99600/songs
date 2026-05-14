# back-end-ts (NestJS)

Spring Boot 백엔드(`back-end/`)를 TypeScript NestJS로 점진 이관 중인 신규 백엔드.
**Strangler Fig 패턴** — `nginx/conf.d/strangler.conf`에서 path-prefix 단위로 라우팅.

## Phase 0 현황 (Setup)

| 항목 | 상태 |
|---|---|
| 프로젝트 스캐폴딩 (NestJS 10) | ✅ |
| TypeScript strict + ESLint + Prettier (package.json 내장) | ✅ |
| JWT util — Spring `jjwt 0.12.6`과 양방향 호환 | ✅ + 단위 테스트 |
| Health endpoint `/health` | ✅ |
| Dockerfile (Node 20 Alpine multi-stage) | ✅ |
| Nginx Strangler 라우팅 골격 | ✅ |
| Phase 1 (Songs 이관) | ⏳ |
| Phase 2 (Auth/OAuth2) | ⏳ |
| Phase 3 (Playlists) | ⏳ |

## 빠른 시작

```bash
cd back-end-ts
pnpm install
cp .env.example .env
# .env 편집 — JWT_SECRET는 반드시 Spring과 동일 값으로 설정
pnpm start:dev
```

브라우저: <http://localhost:8082/health>

## 테스트

```bash
pnpm test        # 단위 테스트 (JWT 호환성 검증 포함)
pnpm test:cov    # 커버리지
```

## JWT 호환성 (중요)

`back-end/` Spring 인스턴스와 `back-end-ts/` NestJS 인스턴스 사이에서 **동일한 JWT를 발급/검증**해야 무중단 전환이 가능합니다.

- **시크릿**: `JWT_SECRET` 환경변수가 양 서버에서 동일해야 함
- **알고리즘**: 시크릿 바이트 길이로 자동 결정 (jjwt `Keys.hmacShaKeyFor` 모사)
  - 32B → HS256 / 48B → HS384 / 64B+ → HS512
- **클레임**: `sub` = userId(String), `exp` = iat + 604800
- **쿠키**: `auth_token`, `path=/`, `Max-Age=604800`, `HttpOnly`, `Secure`, `SameSite=Lax`

운영 시크릿이 어떤 길이인지(→ 어떤 알고리즘이 활성화되는지)를 사전에 확인하세요.
권장: 64+ bytes (HS512) 강제.

> 참고: 현재 로컬 dev secret `local-dev-jwt-secret-key-change-in-production`는 45 bytes → **HS256**이 자동 선택됩니다 (JWT 호환 단위 테스트로 확인).

## 마이그레이션 Phase 진행 순서

1. **Phase 1 — Songs**: `/api/songs/*` (검색, 가사, 외부 API, MongoDB, Caffeine 캐시 대체)
2. **Phase 2 — Auth**: `/api/auth/*`, `/oauth2/*`, `/login/oauth2/*` (Google OAuth2 + JWT 호환성)
3. **Phase 3 — Playlists**: `/api/playlists/*` (TypeORM 4엔티티 + 권한 모델)
4. **Phase 4 — 마무리**: 글로벌 예외 필터, 로깅, 헬스체크 통합
5. **Phase 5 — Cleanup**: Spring 폐기, `back-end-ts/` → `back-end/`로 rename

전환 토글은 `nginx/conf.d/strangler.conf`의 `proxy_pass` 한 줄로 제어.
롤백도 동일하게 한 줄로 가능.
