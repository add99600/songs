package org.example.backendspring.song.service;

import org.example.backendspring.song.client.MananaKaraokeClient;
import org.example.backendspring.song.dto.MananaSongResponse;
import org.example.backendspring.song.entity.Song;
import org.example.backendspring.song.repository.SongRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import org.springframework.beans.factory.annotation.Value;

import org.example.backendspring.song.dto.PagedSongResponse;

import java.util.Collections;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * 노래 검색 비즈니스 로직 서비스.
 */
@Service
public class SongService {

    private static final Logger log = LoggerFactory.getLogger(SongService.class);

    private final SongRepository songRepository;
    private final MongoTemplate mongoTemplate;
    private final MananaKaraokeClient mananaClient;

    /**
     * Spring AOP 프록시 self-injection. 동일 클래스 내부 호출에서도 @Cacheable이 작동하도록 한다.
     */
    private SongService self;

    @Value("${song.search.use-mongodb:false}")
    private boolean useMongodb;

    public SongService(
            SongRepository songRepository,
            MongoTemplate mongoTemplate,
            MananaKaraokeClient mananaClient
    ) {
        this.songRepository = songRepository;
        this.mongoTemplate = mongoTemplate;
        this.mananaClient = mananaClient;
    }

    @Autowired
    public void setSelf(@Lazy SongService self) {
        this.self = self;
    }

    /**
     * 전체 검색 결과를 캐시한다. null/빈 keyword는 호출 전 분기되므로 캐시 키에서도 안전.
     */
    @Cacheable(
        value = "searchResults",
        key = "#keyword == null ? '' : #keyword.trim().toLowerCase()",
        unless = "#result == null || #result.isEmpty()"
    )
    public List<Song> searchAll(String keyword) {
        if (keyword == null || keyword.isBlank()) {
            return Collections.emptyList();
        }

        String trimmed = keyword.trim();

        if (useMongodb) {
            List<Song> mongoResults = searchFromMongo(trimmed);
            if (!mongoResults.isEmpty()) {
                return mongoResults;
            }
            log.info("MongoDB 결과 없음, 외부 API로 fallback 검색: keyword={}", trimmed);
        }

        return searchFromExternalApi(trimmed);
    }

    /**
     * 페이징된 검색 결과를 반환한다. self 프록시 경유로 @Cacheable이 작동한다.
     */
    public PagedSongResponse searchPaged(String keyword, int page, int size) {
        List<Song> allResults = self.searchAll(keyword);
        return PagedSongResponse.of(allResults, page, size);
    }

    /**
     * 외부 API로만 검색 (제목 기준).
     */
    public List<Song> searchFromExternalByTitle(String title) {
        if (title == null || title.isBlank()) {
            return Collections.emptyList();
        }
        List<MananaSongResponse> results = mananaClient.searchByTitle(title.trim());
        return results.stream().map(this::toSong).collect(Collectors.toList());
    }

    /**
     * 외부 API로만 검색 (가수 기준).
     */
    public List<Song> searchFromExternalBySinger(String singer) {
        if (singer == null || singer.isBlank()) {
            return Collections.emptyList();
        }
        List<MananaSongResponse> results = mananaClient.searchBySinger(singer.trim());
        return results.stream().map(this::toSong).collect(Collectors.toList());
    }

    /**
     * 외부 API에서 최신곡 조회.
     */
    public List<Song> getLatestFromExternal() {
        List<MananaSongResponse> results = mananaClient.getLatestSongs();
        return results.stream().map(this::toSong).collect(Collectors.toList());
    }

    /**
     * MongoDB ID로 노래를 단건 조회한다.
     */
    public Song findById(String id) {
        return songRepository.findById(id).orElse(null);
    }

    // ---------------------------------------------------------------
    // Private helpers
    // ---------------------------------------------------------------

    // MongoDB에서 제목 또는 가수명으로 검색
    private List<Song> searchFromMongo(String keyword) {
        try {
            String escaped = Pattern.quote(keyword);
            Criteria criteria = new Criteria().orOperator(
                    Criteria.where("title").regex(escaped, "i"),
                    Criteria.where("singer").regex(escaped, "i")
            );
            Query query = new Query(criteria);
            return mongoTemplate.find(query, Song.class);
        } catch (Exception e) {
            log.warn("MongoDB 검색 실패, 외부 API로 fallback: {}", e.getMessage());
            return Collections.emptyList();
        }
    }

    // 외부 API로 제목 -> 가수 순서로 fallback 검색
    private List<Song> searchFromExternalApi(String keyword) {
        // 제목 검색 먼저 시도
        List<MananaSongResponse> byTitle = mananaClient.searchByTitle(keyword);
        if (!byTitle.isEmpty()) {
            return byTitle.stream().map(this::toSong).collect(Collectors.toList());
        }

        // 제목 결과 없으면 가수명으로 검색
        List<MananaSongResponse> bySinger = mananaClient.searchBySinger(keyword);
        return bySinger.stream().map(this::toSong).collect(Collectors.toList());
    }

    // 외부 API 응답을 Song 엔티티로 변환
    private Song toSong(MananaSongResponse res) {
        Song song = new Song();
        song.setNo(res.getNo());
        song.setTitle(res.getTitle());
        song.setSinger(res.getSinger());
        song.setBrand(res.getBrand());
        song.setReleaseDate(res.getRelease());
        return song;
    }
}
