import { Cache } from 'cache-manager';
import { LyricsService } from './lyrics.service';
import { BugsLyricsProvider } from '../lyrics/bugs-lyrics.provider';

describe('LyricsService', () => {
  let cache: jest.Mocked<Cache>;
  let provider: jest.Mocked<BugsLyricsProvider>;
  let service: LyricsService;

  beforeEach(() => {
    cache = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      reset: jest.fn(),
      wrap: jest.fn(),
    } as unknown as jest.Mocked<Cache>;

    provider = {
      fetchLyrics: jest.fn(),
    } as unknown as jest.Mocked<BugsLyricsProvider>;

    service = new LyricsService(cache, provider);
  });

  it('returns cached response when present', async () => {
    const cached = { songNo: '1', brand: 'tj', lyrics: 'cached!', source: 'external' };
    cache.get.mockResolvedValueOnce(cached);

    const result = await service.getLyrics('1', 'tj', 'title', 'singer');

    expect(result).toEqual(cached);
    expect(provider.fetchLyrics).not.toHaveBeenCalled();
  });

  it('cache key includes title+singer (prevents stale cache for same songNo+brand)', async () => {
    cache.get.mockResolvedValue(null);
    provider.fetchLyrics.mockResolvedValue('lyrics-A');

    await service.getLyrics('1', 'tj', 'TitleA', 'SingerA');
    await service.getLyrics('1', 'tj', 'TitleB', 'SingerB');

    const keys = cache.get.mock.calls.map((c) => c[0]);
    expect(keys[0]).not.toBe(keys[1]);
    expect(keys[0]).toContain('TitleA');
    expect(keys[0]).toContain('SingerA');
    expect(keys[1]).toContain('TitleB');
    expect(keys[1]).toContain('SingerB');
  });

  it('does NOT cache empty results', async () => {
    cache.get.mockResolvedValue(null);
    provider.fetchLyrics.mockResolvedValue('');

    const r = await service.getLyrics('1', 'tj', 'x', 'y');
    expect(r.lyrics).toBe('');
    expect(r.source).toBe('none');
    expect(cache.set).not.toHaveBeenCalled();
  });

  it('caches non-empty result with 24h TTL', async () => {
    cache.get.mockResolvedValue(null);
    provider.fetchLyrics.mockResolvedValue('verse 1\nverse 2');

    const r = await service.getLyrics('99', 'tj', 't', 's');
    expect(r.lyrics).toBe('verse 1\nverse 2');
    expect(r.source).toBe('external');
    expect(cache.set).toHaveBeenCalledTimes(1);
    const [, , ttl] = cache.set.mock.calls[0];
    expect(ttl).toBe(24 * 60 * 60 * 1000);
  });

  it('returns empty when provider returns null', async () => {
    cache.get.mockResolvedValue(null);
    provider.fetchLyrics.mockResolvedValue(null);

    const r = await service.getLyrics('1', 'tj');
    expect(r.lyrics).toBe('');
    expect(r.source).toBe('none');
  });
});
