# Phase 1 Contract: Songs API (NestJS vs Spring)

이 문서는 `back-end/` Spring과 `back-end-ts/` NestJS의 Songs API 응답 계약 호환성을 명시한다.
Nginx Strangler 라우팅 전환 전에 양쪽을 실제로 띄워 동일 요청 → 동일 응답을 확인해야 한다.

## 엔드포인트 매핑

| Method | Path | Spring | NestJS | 변경 |
|---|---|---|---|---|
| GET | `/api/songs?keyword=&page=&size=` | ✅ | ✅ | 동일 |
| GET | `/api/songs/external/title?keyword=` | ✅ | ✅ | 동일 |
| GET | `/api/songs/external/singer?keyword=` | ✅ | ✅ | 동일 |
| GET | `/api/songs/external/latest` | ✅ | ✅ | 동일 |
| GET | `/api/songs/{id}` | ✅ | ✅ | 동일 (404 시 동일 상태코드) |
| POST | `/api/songs/lyrics` (body LyricsRequest) | ✅ (PR #5 이후) | ✅ | 동일 |

> 이전 `GET /api/songs/{songNo}/lyrics`는 PR #5에서 POST로 변경됨.
> `back-end-ts/`는 POST만 지원. Nginx 라우팅 전환 시 PR #5가 master에 머지되어 있어야 함.

## 응답 스키마

### `GET /api/songs` → `PagedSongResponse`

```json
{
  "content": [
    { "id": "ObjectId-string-or-null", "no": "12345", "title": "Spring Day", "singer": "BTS", "brand": "tj", "nationType": null, "releaseDate": "2017-02-13" }
  ],
  "page": 0,
  "size": 10,
  "totalElements": 25,
  "totalPages": 3
}
```

**필드 일치 보장**:
- 필드명 5종(`content`, `page`, `size`, `totalElements`, `totalPages`) — 단위 테스트로 검증 (`paged-song-response.spec.ts`)
- `totalPages` 계산: `Math.ceil(totalElements / size)` — Spring `(int) Math.ceil((double) total / size)`와 동등
- 빈 결과 시 `totalPages: 0` (Spring: 0 / size = 0, Math.ceil(0) = 0 동일)
- `content`의 각 항목: Spring `Song` 엔티티의 7개 필드(`id, no, title, singer, brand, nationType, releaseDate`)와 동일 키

### `POST /api/songs/lyrics` → `LyricsResponse`

```json
{ "songNo": "12345", "brand": "tj", "lyrics": "verse 1\nverse 2\n...", "source": "external" }
```

- 미발견 시: `{ ..., "lyrics": "", "source": "none" }`
- 필드 4종 일치 — 단위 테스트로 검증 (`lyrics-response.spec.ts`)
- `source = "external"`은 Bugs 스크래핑 성공 시. 향후 다른 출처 추가 시 라벨 추가.

### `GET /api/songs/external/*` → `SongItem[]`

배열의 각 항목 필드: `{ no, title, singer, brand, releaseDate }` (Manana 응답 매핑).
Spring은 `Song` 객체에 `id`/`nationType`을 null로 두고 직렬화하지만, NestJS는 undefined를 직렬화 시 누락.

**중요한 클라이언트 영향 점검**:
- 프론트에서 `song.id` 또는 `song.nationType`을 외부 API 결과에서 사용하는지 확인 필요
- 사용하지 않으면 그대로 OK. 사용하면 NestJS 응답에서 `id: null` 명시 필요 → Phase 1 마지막에 확인.

## 회귀 방지 체크리스트

전환 전 수동 검증:

1. [ ] Spring 8081에 `GET /api/songs?keyword=봄날` → 응답 JSON 저장
2. [ ] NestJS 8082에 동일 요청 → 응답 JSON 저장
3. [ ] `diff` 또는 `jq` 비교 — 필드명/순서/타입 동일 확인 (`id` 필드 처리만 다를 수 있음)
4. [ ] `POST /api/songs/lyrics` body `{ "songNo": "...", "title": "봄날", "singer": "BTS" }` — Bugs 스크래핑 결과 동일
5. [ ] `GET /api/songs/{잘못된id}` → 404 응답 본문 비교

## 자동화 가능 항목 (Phase 4)

- `nestjs/swagger`로 OpenAPI 추출 + `springdoc-openapi`로 Spring 스펙 추출 → JSON Schema diff
- contract 테스트: 동일 요청 시리즈를 양 서버에 던지고 응답 트리 비교
