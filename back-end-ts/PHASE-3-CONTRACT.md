# Phase 3 Contract: Playlists API (NestJS vs Spring)

## 엔드포인트 매핑

| Method | Path | Spring | NestJS | 인증 |
|---|---|---|---|---|
| GET | `/api/playlists` | ✅ | ✅ | JwtAuthGuard |
| GET | `/api/playlists/public` | ✅ | ✅ | (none) |
| GET | `/api/playlists/shared` | ✅ | ✅ | JwtAuthGuard |
| GET | `/api/playlists/:id` | ✅ (PR #5 추가) | ✅ | JwtAuthGuard |
| POST | `/api/playlists` | ✅ | ✅ | JwtAuthGuard |
| PUT | `/api/playlists/:id` | ✅ | ✅ | JwtAuthGuard |
| DELETE | `/api/playlists/:id` | ✅ | ✅ | JwtAuthGuard |
| GET | `/api/playlists/:playlistId/songs` | ✅ | ✅ | JwtAuthGuard |
| POST | `/api/playlists/:id/songs` | ✅ | ✅ | JwtAuthGuard |
| DELETE | `/api/playlists/:id/songs/:songId` | ✅ | ✅ | JwtAuthGuard |

## 응답 스키마

### `PlaylistResponse`
```json
{ "id": 42, "name": "My List", "description": "desc or null", "isPublic": true, "createdAt": "2024-01-15T10:30:00.000Z" }
```

### `PlaylistSongResponse`
```json
{
  "id": 11, "songId": "song-abc", "songNo": "12345", "songTitle": "Spring Day",
  "songSinger": "BTS", "songBrand": "tj", "sortOrder": 3,
  "lyricsNote": null, "extraInfo": null, "addedAt": "2024-01-15T10:30:00.000Z"
}
```

단위 테스트(`*.spec.ts`)로 필드명/순서/타입/null 처리 검증 완료.

## 권한 모델

| 작업 | 소유자 | 공유 사용자 | 공개 리스트 누구나 | 그 외 |
|---|---|---|---|---|
| GET 곡 목록 | ✅ | ✅ | ✅ (`isPublic=true`) | 403 Forbidden |
| GET 단일 조회 | ✅ | ✅ | ✅ | 403 |
| 수정 / 삭제 / 곡 추가 / 곡 삭제 | ✅ | ❌ Forbidden | ❌ Forbidden | 403 |

> Spring과 동일. `verifyOwner`는 소유자 ID strict 일치만 허용.

## TypeORM 매핑 핵심

- `synchronize: false` — 기존 PostgreSQL 스키마 그대로 재사용
- SnakeNamingStrategy로 컬럼명 자동 매핑 (`is_public`, `owner_id`, `created_at`, etc.)
- bigint id는 TypeORM 기본값(string)으로 노출 후 응답 직렬화 시 number로 변환
- `@ManyToOne(LAZY)` Spring → TypeORM 기본 lazy (`eager: false`)
- `@Transactional` Spring → `DataSource.transaction()` 명시적 사용 (addSong, deletePlaylist)

## addSong sort_order 처리 변경 (Spring 대비)

| 항목 | Spring | NestJS |
|---|---|---|
| 알고리즘 | 마지막 곡의 sortOrder + 1 (전체 정렬 후 last) | MAX(sortOrder) + 1 (단일 쿼리) |
| 빈 플레이리스트 | `0` | `0` |
| 동시 추가 race | unique 제약으로 막지만 갭 가능 | 동일하게 막음, 트랜잭션 내 |

성능과 의도가 동등. 단위 테스트로 검증.

## 의도된 비호환

| 항목 | Spring | NestJS |
|---|---|---|
| 미존재 playlist | 500 (NoSuchElementException) | 404 (NotFoundException) |
| 미존재 song 삭제 | 500 (NoSuchElementException) | 404 |
| 권한 거부 | 403 (AccessDeniedException → Spring 글로벌 핸들러) | 403 (ForbiddenException) |
| 중복 곡 추가 | 400 (IllegalArgumentException) | 409 (ConflictException) |

> 중복 시 409가 의미적으로 더 정확. 프론트의 `addSong` 에러 핸들러(SongCard.tsx)는
> 이미 409를 "이미 추가된 곡입니다"로 처리하므로 호환됨.

## 회귀 방지 체크리스트

수동 시나리오:
1. [ ] 사용자 A로 플레이리스트 생성 → 응답 `id` 받고 `description: null` 확인
2. [ ] 비공개 플레이리스트에 사용자 B가 접근 → 403
3. [ ] 같은 플레이리스트를 공개로 변경 → 사용자 B 접근 200
4. [ ] 곡 추가 → sortOrder 0 → 두 번째 추가 → sortOrder 1
5. [ ] 같은 songId 재추가 → 409
6. [ ] 플레이리스트 삭제 → playlist_songs도 함께 삭제 (트랜잭션)
7. [ ] /api/playlists/public은 비로그인으로 접근 200
