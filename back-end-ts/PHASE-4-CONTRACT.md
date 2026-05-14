# Phase 4 Contract: Cross-cutting (예외 + 검증 + 헬스체크)

Phase 4는 모듈을 추가하지 않고 **응답 포맷·헬스체크·관측성**을 Spring과 일치시킨다.

## 에러 응답 포맷 (Spring GlobalExceptionHandler 1:1)

| 상황 | Status | Body |
|---|---|---|
| 검증 실패 | 400 | `{ "message": "입력값 검증에 실패했습니다.", "errors": { "<field>": "<msg>" } }` |
| Bad request (단일) | 400 | `{ "message": "..." }` |
| 미인증 (JwtAuthGuard) | 401 | `{ "message": "Unauthorized" }` |
| 권한 없음 | 403 | `{ "message": "해당 플레이리스트에 대한 권한이 없습니다." }` |
| 리소스 없음 | 404 | `{ "message": "플레이리스트를 찾을 수 없습니다. id=..." }` |
| 중복 충돌 | 409 | `{ "message": "이미 플레이리스트에 추가된 곡입니다. ..." }` |
| 처리되지 않은 예외 | 500 | `{ "message": "서버 내부 오류가 발생했습니다." }` (stacktrace는 로그만) |

NestJS 기본 `{ statusCode, message, error }` 포맷은 모두 `{ message, errors? }`로 단일화.

## 검증 파이프 (`createValidationPipe`)

- `whitelist: true` — DTO에 없는 필드 자동 제거
- `transform: true` — 평문 객체를 클래스 인스턴스로 변환
- `enableImplicitConversion: true` — query string의 "0" → 0 변환
- `exceptionFactory`: class-validator 결과를 **필드명 기반 맵**으로 flatten
  - nested 시 dot-notation (`address.city`)
  - 같은 필드 다중 violation 시 마지막 메시지 채택

## 헬스체크 라우팅

| Path | 용도 |
|---|---|
| `GET /health` | NestJS 표준 |
| `GET /actuator/health` | Spring Boot Actuator 호환 alias (Nginx 헬스체크 path 재사용) |

응답 형식:
```json
{ "status": "UP", "service": "back-end-ts", "timestamp": "2026-05-14T00:00:00.000Z" }
```

## 적용 위치

- `main.ts`:
  - `app.useGlobalPipes(createValidationPipe())`
  - `app.useGlobalFilters(new GlobalExceptionFilter())`
- 컨트롤러 메서드별 별도 `@UsePipes`/`@UseFilters` 불필요.

## 회귀 방지 체크리스트

수동 시나리오:
1. [ ] `POST /api/playlists` body `{}` → 400 + `errors.name` 메시지 포함
2. [ ] `GET /api/playlists/999999` (없는 id) → 404 + `message` 한국어
3. [ ] 비로그인으로 `GET /api/playlists` → 401 (Passport 기본)
4. [ ] 다른 사용자 플레이리스트 수정 시도 → 403
5. [ ] 같은 곡 두 번 추가 → 409
6. [ ] 서버 내부 throw → 500 + 일반 메시지 (stacktrace는 stderr 로그만)
7. [ ] `GET /actuator/health` 200 OK
