# Phase 2 Contract: Auth API (NestJS vs Spring)

## 엔드포인트 매핑

| Method | Path | Spring | NestJS | 호환 |
|---|---|---|---|---|
| GET | `/oauth2/authorization/google` | ✅ (Spring auto) | ✅ (GoogleAuthGuard) | Google 인가 페이지로 redirect |
| GET | `/login/oauth2/code/google` | ✅ | ✅ | JWT 발급 + 쿠키 + redirect to frontend |
| POST | `/api/auth/logout` | ✅ | ✅ | auth_token 쿠키 만료 |
| GET | `/api/auth/me` | ✅ (인증 필요) | ✅ (JwtAuthGuard) | UserResponse |

## JWT 호환성 (Phase 0에서 단위 테스트로 검증)

- **시크릿**: `JWT_SECRET` 환경변수가 Spring/NestJS 양쪽 동일해야 함
- **알고리즘**: 시크릿 바이트 길이 자동 결정 (32B→HS256 / 48B→HS384 / 64B+→HS512)
- **클레임**: `sub` = userId(String), `iat`, `exp`(7d = 604800s)

## 쿠키 호환성 (Spring `ResponseCookie`와 1:1)

```
Set-Cookie: auth_token=<jwt>; Path=/; Max-Age=604800; HttpOnly; Secure; SameSite=Lax
```

단위 테스트(`cookie.util.spec.ts`)로 옵션 일치 검증 완료.

## 응답 스키마

### `GET /api/auth/me` → `UserResponse`

```json
{ "id": 42, "email": "alice@example.com", "nickname": "Alice", "profileImageUrl": "https://..." }
```

- 필드 4종 일치 (`id`, `email`, `nickname`, `profileImageUrl`)
- TypeORM `bigint` → JS `number` 변환 (안전 정수 범위 가정)
- `profileImageUrl` 없을 때 `null` (Spring과 동일)

### `POST /api/auth/logout` → 200 OK (빈 본문)

- `Set-Cookie: auth_token=; Max-Age=0; ...`

### 인증 실패 응답

| 시나리오 | Spring | NestJS |
|---|---|---|
| `/api/auth/me`에 토큰 없음 | 401 | 401 (Passport 기본) |
| 토큰 위조/만료 | 401 | 401 |
| user not found (ID는 유효한 JWT지만 DB에 없음) | 500 (NoSuchElementException) | 404 NotFoundException |

> **차이**: User 미존재 시 NestJS는 404, Spring은 500. 사용자가 영향받지 않으려면
> AuthController에서 `NoSuchElementException`을 `EntityNotFoundException` → 404로 매핑하는
> 글로벌 핸들러를 Spring에도 추가하는 게 일관성에 좋음. 현재 프론트 동작에는 영향 없음.

## Google OAuth Console 설정

- **redirect URI**: `http://localhost:8082/login/oauth2/code/google` 등록 필요
- (Spring 8081 + NestJS 8082 둘 다 등록해두면 Strangler 라우팅 어느 쪽에서든 동작)

## 회귀 방지 체크리스트

1. [ ] Spring에서 발급한 토큰을 NestJS `/api/auth/me`로 전송 → 200
2. [ ] NestJS에서 발급한 토큰을 Spring `/api/auth/me`로 전송 → 200
3. [ ] 양쪽에서 쿠키 헤더 `diff` (Path, Max-Age, HttpOnly, Secure, SameSite)
4. [ ] 로그아웃 후 쿠키 Max-Age=0 확인
5. [ ] Google OAuth flow 수동 테스트 (양 서버)

## 알려진 비호환 (의도된 차이)

- User 미존재 시 status code: Spring 500 vs NestJS 404 (NestJS 쪽이 더 의미적으로 정확)
- `/api/auth/me` 미인증 응답 본문 포맷 — Spring `{ message, ... }` vs NestJS `{ statusCode, message }` (작은 차이, 프론트는 401 status만 확인)
