# back-end (NestJS)

NestJS + TypeScript 기반 백엔드. PostgreSQL(TypeORM) + MongoDB(Mongoose) 이중 DB.
**Spring Boot에서 마이그레이션 완료** (Phase 5 cutover).

## 기술 스택

| 영역 | 기술 |
|---|---|
| 런타임 | Node.js 20 LTS + TypeScript 5.7 (strict) |
| 프레임워크 | NestJS 10 |
| PostgreSQL ORM | TypeORM 0.3 (synchronize: false) + SnakeNamingStrategy |
| MongoDB ODM | Mongoose 8 |
| 인증 | Passport (google-oauth20 + jwt) + jsonwebtoken |
| 캐시 | cache-manager (in-memory LRU, lyrics 24h / search 1h TTL) |
| 스크래핑 | cheerio (Bugs Music) |
| 외부 API | axios (Manana 노래방 API) |
| 검증 | class-validator + class-transformer |

## 빠른 시작

```bash
cd back-end
pnpm install
cp .env.example .env
# .env 편집:
#  - JWT_SECRET (32+ bytes 필수)
#  - DB_PASSWORD
#  - GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET (OAuth2 사용 시)
pnpm start:dev
```

기본 포트: **8081** (`PORT` 환경변수로 변경 가능).

확인: <http://localhost:8081/health>

## 테스트

```bash
pnpm test        # 단위 테스트 (93+ 케이스)
pnpm test:cov    # 커버리지
```

## 주요 엔드포인트

| Method | Path | 설명 |
|---|---|---|
| GET | `/health`, `/actuator/health` | 헬스체크 |
| GET | `/oauth2/authorization/google` | Google OAuth2 시작 |
| GET | `/login/oauth2/code/google` | OAuth2 콜백 (JWT 쿠키 발급 + frontend redirect) |
| POST | `/api/auth/logout` | 로그아웃 (쿠키 만료) |
| GET | `/api/auth/me` | 현재 사용자 |
| GET | `/api/songs` | 검색 (페이징 + 캐시) |
| GET | `/api/songs/external/{title\|singer\|latest}` | 외부 API 직접 호출 |
| GET | `/api/songs/:id` | MongoDB id로 조회 |
| POST | `/api/songs/lyrics` | 가사 조회 (body: songNo/brand/title/singer) |
| GET | `/api/playlists`, `/public`, `/shared`, `/:id` | 플레이리스트 조회 |
| POST/PUT/DELETE | `/api/playlists/:id` | 플레이리스트 생성/수정/삭제 |
| GET/POST/DELETE | `/api/playlists/:id/songs[/:songId]` | 플레이리스트 곡 관리 |

## JWT 설정

- **알고리즘**: secret 바이트 길이로 자동 결정 (jjwt `Keys.hmacShaKeyFor` 모사)
  - 32B → HS256 / 48B → HS384 / 64B+ → HS512
- **클레임**: `sub` = userId(String), `exp` = iat + 604800 (7d)
- **쿠키**: `auth_token`, `path=/`, `Max-Age=604800`, `HttpOnly`, `Secure`, `SameSite=Lax`
- **추출 우선순위**: `Authorization: Bearer` 헤더 → `auth_token` 쿠키

권장: 운영 secret을 **64+ bytes(HS512)** 로 고정.

## Phase 마이그레이션 히스토리

자세한 내용은 각 Phase contract 문서 참조:
- [PHASE-1-CONTRACT.md](PHASE-1-CONTRACT.md) — Songs (검색/가사/외부 API)
- [PHASE-2-CONTRACT.md](PHASE-2-CONTRACT.md) — Auth (OAuth2/JWT/쿠키)
- [PHASE-3-CONTRACT.md](PHASE-3-CONTRACT.md) — Playlists (CRUD/권한/트랜잭션)
- [PHASE-4-CONTRACT.md](PHASE-4-CONTRACT.md) — Cross-cutting (예외 필터/검증/헬스)

## Docker

```bash
docker build -t songs-back-end .
docker run -p 8081:8081 --env-file .env songs-back-end
```

Nginx reverse proxy 설정: [`nginx/conf.d/default.conf`](../nginx/conf.d/default.conf)
