package org.example.backendspring.song.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * 가사 조회 요청 DTO. 메타데이터(title/singer)는 외부 검색 정확도 향상을 위해 사용된다.
 */
public class LyricsRequest {

    @Pattern(regexp = "^[A-Za-z0-9_-]{1,30}$", message = "songNo는 영숫자/하이픈/언더스코어만 허용됩니다")
    private String songNo;

    @Size(max = 10)
    private String brand;

    @Size(max = 200)
    private String title;

    @Size(max = 200)
    private String singer;

    public String getSongNo() {
        return songNo;
    }

    public void setSongNo(String songNo) {
        this.songNo = songNo;
    }

    public String getBrand() {
        return brand;
    }

    public void setBrand(String brand) {
        this.brand = brand;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getSinger() {
        return singer;
    }

    public void setSinger(String singer) {
        this.singer = singer;
    }
}
