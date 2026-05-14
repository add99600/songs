package org.example.backendspring.song.lyrics;

import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Bugs Music 기반 가사 조회 제공자. Jsoup으로 안전하게 HTML을 파싱한다.
 */
@Component
public class BugsLyricsProvider implements LyricsProvider {

    private static final Logger log = LoggerFactory.getLogger(BugsLyricsProvider.class);
    private static final String USER_AGENT =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    private static final Pattern TRACK_ID_PATTERN = Pattern.compile("/track/(\\d+)");

    private final RestClient restClient;

    public BugsLyricsProvider(RestClient.Builder restClientBuilder) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(10));

        this.restClient = restClientBuilder
                .requestFactory(factory)
                .baseUrl("https://music.bugs.co.kr")
                .defaultHeader("User-Agent", USER_AGENT)
                .build();
    }

    @Override
    public String fetchLyrics(String songNo, String brand, String title, String singer) {
        if (title == null || title.isBlank() || singer == null || singer.isBlank()) {
            return null;
        }

        try {
            String query = singer + " " + title;
            String searchHtml = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/search/track")
                            .queryParam("q", query)
                            .build())
                    .retrieve()
                    .body(String.class);

            if (searchHtml == null || searchHtml.isEmpty()) {
                return null;
            }

            String trackId = extractTrackId(searchHtml);
            if (trackId == null) {
                log.debug("Bugs 검색 결과에서 트랙 ID를 찾을 수 없음: query={}", query);
                return null;
            }

            String trackHtml = restClient.get()
                    .uri("/track/" + trackId)
                    .retrieve()
                    .body(String.class);

            if (trackHtml == null || trackHtml.isEmpty()) {
                return null;
            }

            String lyrics = extractLyrics(trackHtml);
            if (lyrics != null && !lyrics.isBlank()) {
                log.info("Bugs Music 가사 조회 성공: title={}, singer={}", title, singer);
                return lyrics;
            }

            log.debug("Bugs 트랙 페이지에서 가사를 찾을 수 없음: trackId={}", trackId);
            return null;
        } catch (Exception e) {
            log.warn("Bugs Music 가사 조회 실패: title={}, singer={}, error={}", title, singer, e.getMessage());
            return null;
        }
    }

    /**
     * Jsoup으로 검색 결과에서 첫 번째 /track/{id} 링크의 ID를 추출한다.
     */
    private String extractTrackId(String html) {
        Document doc = Jsoup.parse(html);
        Elements links = doc.select("a[href*=/track/]");
        for (Element link : links) {
            String href = link.attr("href");
            Matcher m = TRACK_ID_PATTERN.matcher(href);
            if (m.find()) {
                return m.group(1);
            }
        }
        return null;
    }

    /**
     * Jsoup으로 가사 영역을 추출한다. xmp 태그 우선, lyricsContainer fallback.
     * <br> 태그는 줄바꿈으로 보존된다.
     */
    private String extractLyrics(String html) {
        Document doc = Jsoup.parse(html);

        Element xmp = doc.selectFirst("xmp");
        if (xmp != null) {
            return cleanLyricsHtml(xmp.html());
        }

        Element container = doc.selectFirst("[id*=lyricsContainer], .lyricsContainer, #lyricsContainer");
        if (container != null) {
            return cleanLyricsHtml(container.html());
        }

        return null;
    }

    /**
     * <br>을 줄바꿈으로 변환 후 모든 HTML 태그를 제거하고 엔티티를 디코드한다.
     */
    private String cleanLyricsHtml(String html) {
        if (html == null) return null;
        String withNewlines = html.replaceAll("(?i)<br\\s*/?>", "\n");
        return Jsoup.parse(withNewlines).wholeText().trim();
    }
}
