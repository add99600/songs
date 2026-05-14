import { Playlist } from '../entities/playlist.entity';
import { PlaylistResponse } from './playlist-response.dto';

describe('PlaylistResponse.from (Spring parity)', () => {
  const base: Playlist = {
    id: '42',
    ownerId: '7',
    owner: { id: '7' } as never,
    name: 'My List',
    description: 'desc',
    isPublic: true,
    createdAt: new Date('2024-01-15T10:30:00Z'),
    updatedAt: new Date('2024-01-15T10:30:00Z'),
  };

  it('extracts public fields with id as number', () => {
    const r = PlaylistResponse.from(base);
    expect(r).toEqual({
      id: 42,
      name: 'My List',
      description: 'desc',
      isPublic: true,
      createdAt: '2024-01-15T10:30:00.000Z',
    });
  });

  it('description null when missing', () => {
    const r = PlaylistResponse.from({ ...base, description: undefined });
    expect(r.description).toBeNull();
  });

  it('field shape matches Spring serialization keys exactly', () => {
    const r = PlaylistResponse.from(base);
    expect(Object.keys(r).sort()).toEqual(
      ['createdAt', 'description', 'id', 'isPublic', 'name'].sort(),
    );
  });
});
