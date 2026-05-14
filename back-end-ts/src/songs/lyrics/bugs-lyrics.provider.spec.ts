import { BugsLyricsProvider } from './bugs-lyrics.provider';

describe('BugsLyricsProvider', () => {
  let provider: BugsLyricsProvider;

  beforeEach(() => {
    provider = new BugsLyricsProvider();
  });

  describe('extractTrackId', () => {
    it('returns first /track/{id} from anchor href', () => {
      const html = `
        <html><body>
          <a href="/track/12345">song A</a>
          <a href="/track/67890">song B</a>
        </body></html>
      `;
      expect(provider.extractTrackId(html)).toBe('12345');
    });

    it('returns null when no track link exists', () => {
      const html = `<html><body><a href="/album/1">album</a></body></html>`;
      expect(provider.extractTrackId(html)).toBeNull();
    });

    it('handles tracks at various URL positions', () => {
      const html = `<a href="https://music.bugs.co.kr/track/999?from=search">x</a>`;
      expect(provider.extractTrackId(html)).toBe('999');
    });
  });

  describe('extractLyrics', () => {
    it('extracts lyrics from <xmp> preserving line breaks via <br>', () => {
      const html = `
        <html><body>
          <xmp>line one<br>line two<br/>line three</xmp>
        </body></html>
      `;
      const result = provider.extractLyrics(html);
      expect(result).toContain('line one');
      expect(result).toContain('line two');
      expect(result).toContain('line three');
      // <br>이 줄바꿈으로 보존되었는지
      expect(result?.split('\n').length).toBeGreaterThanOrEqual(3);
    });

    it('falls back to lyricsContainer when xmp missing', () => {
      const html = `
        <html><body>
          <div id="lyricsContainer">fallback<br>verse</div>
        </body></html>
      `;
      const result = provider.extractLyrics(html);
      expect(result).toContain('fallback');
      expect(result).toContain('verse');
    });

    it('returns null when no lyrics container present', () => {
      const html = `<html><body><p>no lyrics here</p></body></html>`;
      expect(provider.extractLyrics(html)).toBeNull();
    });

    it('strips nested HTML tags inside xmp safely (regression vs old regex parser)', () => {
      const html = `
        <xmp>
          <div>verse 1<br>line two</div>
          <span>verse 2</span>
        </xmp>
      `;
      const result = provider.extractLyrics(html);
      expect(result).not.toContain('<div>');
      expect(result).not.toContain('<span>');
      expect(result).toContain('verse 1');
      expect(result).toContain('verse 2');
    });
  });

  describe('cleanLyricsHtml', () => {
    it('converts <br> variants to newline', () => {
      const result = provider.cleanLyricsHtml('a<br>b<br/>c<BR />d');
      expect(result).toBe('a\nb\nc\nd');
    });

    it('decodes HTML entities', () => {
      const result = provider.cleanLyricsHtml('a &amp; b &lt; c');
      expect(result).toBe('a & b < c');
    });

    it('trims leading/trailing whitespace', () => {
      expect(provider.cleanLyricsHtml('  \n  hello  \n  ')).toBe('hello');
    });

    it('returns empty string for null/empty input', () => {
      expect(provider.cleanLyricsHtml('')).toBe('');
    });
  });

  describe('fetchLyrics input guards', () => {
    it('returns null when title is missing', async () => {
      expect(await provider.fetchLyrics('1', 'tj', '', 'singer')).toBeNull();
      expect(await provider.fetchLyrics('1', 'tj', undefined, 'singer')).toBeNull();
    });

    it('returns null when singer is missing', async () => {
      expect(await provider.fetchLyrics('1', 'tj', 'title', '')).toBeNull();
      expect(await provider.fetchLyrics('1', 'tj', 'title', undefined)).toBeNull();
    });
  });
});
