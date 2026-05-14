# Songs - 플레이리스트 관리 서비스

노래를 검색하고 나만의 플레이리스트를 만들어 공유할 수 있는 웹 서비스입니다.

---

## 프로젝트 구조

```
songs/
├── front-end/       # React 18 + TypeScript + Vite + shadcn/ui + Tailwind CSS
├── back-end/        # NestJS 10 + TypeScript + TypeORM + Mongoose
├── song-crawling/   # Python 크롤링 스크립트
└── nginx/           # 리버스 프록시 설정
```

---

## 주요 기능

- Google OAuth2 로그인 (JWT httpOnly 쿠키)
- 노래 검색 (Manana API + MongoDB, in-memory 캐시)
- 가사 조회 (Bugs Music 스크래핑, 24h 캐시)
- 내 플레이리스트 관리 (생성·수정·삭제, 곡 추가/제거, 정렬)
- 플레이리스트 공유 (공개/비공개/사용자 단위)

---

## 기술 스택

| 구분 | 기술 |
|------|------|
| 프론트엔드 | React 18 + TypeScript + Vite + shadcn/ui + Tailwind CSS v4 |
| 백엔드 | NestJS 10 + TypeScript 5.7 + Passport + class-validator |
| PostgreSQL | TypeORM 0.3 (users, playlists, playlist_songs, playlist_shares) |
| MongoDB | Mongoose 8 (collection: `tj_songs`) |
| 인증 | Google OAuth2 + JWT (httpOnly 쿠키, jsonwebtoken) |
| 캐시 | cache-manager (in-memory LRU) |
| HTML 파싱 | cheerio |
| 크롤러 | Python 3 |
| 리버스 프록시 | Nginx |

---

## 인증 흐름 (Google OAuth2 + JWT)

```
1. 프론트 → GET /oauth2/authorization/google
2. NestJS GoogleAuthGuard → Google 로그인 페이지 redirect
3. Google 로그인 완료 → GET /login/oauth2/code/google
4. GoogleStrategy.validate() → AuthService.upsertGoogleUser (PostgreSQL)
5. AuthController.googleCallback → JWT 발급 + auth_token httpOnly 쿠키
6. 프론트 /oauth2/callback 로 redirect
7. 이후 요청은 쿠키에 담긴 JWT로 자동 인증 (JwtAuthGuard)
```

---

## 로컬 실행

**백엔드** (포트 8081)
```bash
cd back-end
pnpm install
cp .env.example .env
# .env 편집 — JWT_SECRET, DB_PASSWORD 필수
pnpm start:dev
```

**프론트엔드** (포트 5200)
```bash
cd front-end
npm install
npm run dev
```

**크롤러**
```bash
cd song-crawling
pip install -r requirements.txt
python crawling.py
```

---

## 환경 요구사항

- Node.js 20 LTS, pnpm 9+
- PostgreSQL 13+ (포트 9960)
- MongoDB 5+ (포트 27017)
- Python 3.9+ (크롤러용)
- Google Cloud Console에 OAuth2 클라이언트 등록 (redirect URI: `http://localhost:8081/login/oauth2/code/google`)

---

## 마이그레이션 히스토리

본 프로젝트는 Spring Boot 4.0.3 → NestJS 10으로 5단계 점진 마이그레이션(Strangler Fig)을 완료했습니다.
세부 사항: [`back-end/PHASE-{1..4}-CONTRACT.md`](back-end/).
