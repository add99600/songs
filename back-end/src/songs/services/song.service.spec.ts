import { ConfigService } from '@nestjs/config';
import { Cache } from 'cache-manager';
import { Model } from 'mongoose';
import { MananaKaraokeClient } from '../clients/manana-karaoke.client';
import { Song, SongDocument } from '../schemas/song.schema';
import { SongService } from './song.service';

function makeService(opts: {
  useMongodb?: boolean;
  mongoFind?: jest.Mock;
  findById?: jest.Mock;
  mananaTitle?: jest.Mock;
  mananaSinger?: jest.Mock;
  cacheGet?: jest.Mock;
  cacheSet?: jest.Mock;
}): SongService {
  const songModel = {
    find:
      opts.mongoFind ??
      jest.fn().mockReturnValue({ lean: () => ({ exec: () => Promise.resolve([]) }) }),
    findById:
      opts.findById ??
      jest.fn().mockReturnValue({ lean: () => ({ exec: () => Promise.resolve(null) }) }),
  } as unknown as Model<SongDocument>;

  const cache = {
    get: opts.cacheGet ?? jest.fn().mockResolvedValue(null),
    set: opts.cacheSet ?? jest.fn().mockResolvedValue(undefined),
  } as unknown as Cache;

  const manana = {
    searchByTitle: opts.mananaTitle ?? jest.fn().mockResolvedValue([]),
    searchBySinger: opts.mananaSinger ?? jest.fn().mockResolvedValue([]),
    getLatestSongs: jest.fn().mockResolvedValue([]),
  } as unknown as MananaKaraokeClient;

  const config = {
    get: (key: string) =>
      key === 'SONG_SEARCH_USE_MONGODB' ? (opts.useMongodb ? 'true' : 'false') : undefined,
  } as unknown as ConfigService;

  return new SongService(songModel, cache, manana, config);
}

describe('SongService.searchAll', () => {
  it('returns empty for null/blank keyword', async () => {
    const svc = makeService({});
    expect(await svc.searchAll(undefined)).toEqual([]);
    expect(await svc.searchAll('')).toEqual([]);
    expect(await svc.searchAll('   ')).toEqual([]);
  });

  it('returns cached result without calling sources', async () => {
    const cached = [{ no: '1', title: 'A' }];
    const cacheGet = jest.fn().mockResolvedValue(cached);
    const cacheSet = jest.fn();
    const mananaTitle = jest.fn();
    const svc = makeService({ cacheGet, cacheSet, mananaTitle });

    expect(await svc.searchAll('hello')).toEqual(cached);
    expect(mananaTitle).not.toHaveBeenCalled();
    expect(cacheSet).not.toHaveBeenCalled();
  });

  it('uses trimmed+lowercased keyword as cache key', async () => {
    const cacheGet = jest.fn().mockResolvedValue(null);
    const cacheSet = jest.fn();
    const mananaTitle = jest.fn().mockResolvedValue([{ no: '1', title: 'A' }]);
    const svc = makeService({ cacheGet, cacheSet, mananaTitle });

    await svc.searchAll('  HeLLo  ');
    expect(cacheGet.mock.calls[0][0]).toBe('searchResults:hello');
    expect(cacheSet.mock.calls[0][0]).toBe('searchResults:hello');
  });

  it('does not cache empty results', async () => {
    const cacheSet = jest.fn();
    const mananaTitle = jest.fn().mockResolvedValue([]);
    const mananaSinger = jest.fn().mockResolvedValue([]);
    const svc = makeService({ cacheSet, mananaTitle, mananaSinger });

    expect(await svc.searchAll('hello')).toEqual([]);
    expect(cacheSet).not.toHaveBeenCalled();
  });

  it('falls back from MongoDB to Manana when mongo empty and use-mongodb=true', async () => {
    const mongoExec = jest.fn().mockResolvedValue([]);
    const mongoFind = jest.fn().mockReturnValue({ lean: () => ({ exec: mongoExec }) });
    const mananaTitle = jest.fn().mockResolvedValue([{ no: '99', title: 'X' }]);
    const svc = makeService({ useMongodb: true, mongoFind, mananaTitle });

    const r = await svc.searchAll('keyword');
    expect(r).toHaveLength(1);
    expect(r[0].no).toBe('99');
    expect(mongoFind).toHaveBeenCalled();
    expect(mananaTitle).toHaveBeenCalled();
  });

  it('falls back from Manana title to Manana singer when title returns empty', async () => {
    const mananaTitle = jest.fn().mockResolvedValue([]);
    const mananaSinger = jest.fn().mockResolvedValue([{ no: '7', singer: 'IU' }]);
    const svc = makeService({ mananaTitle, mananaSinger });

    const r = await svc.searchAll('IU');
    expect(r).toEqual([
      { no: '7', singer: 'IU', title: undefined, brand: undefined, releaseDate: undefined },
    ]);
    expect(mananaTitle).toHaveBeenCalled();
    expect(mananaSinger).toHaveBeenCalled();
  });

  it('escapes regex metacharacters in Mongo query (regression: regex injection)', async () => {
    let capturedFilter: unknown;
    const mongoFind = jest.fn().mockImplementation((filter: unknown) => {
      capturedFilter = filter;
      return { lean: () => ({ exec: () => Promise.resolve([]) }) };
    });
    const svc = makeService({ useMongodb: true, mongoFind });

    await svc.searchAll('a.b*c');

    const filter = capturedFilter as {
      $or: Array<{ title?: { $regex: string }; singer?: { $regex: string } }>;
    };
    const titleRegex = filter.$or[0].title?.$regex;
    expect(titleRegex).toBe('a\\.b\\*c');
  });
});
