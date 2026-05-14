import { User } from '../entities/user.entity';
import { UserResponse } from './user-response.dto';

describe('UserResponse.from (Spring parity)', () => {
  it('extracts only public fields', () => {
    const user: User = {
      id: '42',
      oauthProvider: 'google',
      oauthSubject: 'abc',
      email: 'alice@example.com',
      nickname: 'Alice',
      profileImageUrl: 'https://pic/a.jpg',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const r = UserResponse.from(user);
    expect(r).toEqual({
      id: 42,
      email: 'alice@example.com',
      nickname: 'Alice',
      profileImageUrl: 'https://pic/a.jpg',
    });
  });

  it('id is converted from TypeORM bigint string to number (Spring Long parity)', () => {
    const user = { id: '123', email: 'x', nickname: 'x', profileImageUrl: null } as User;
    const r = UserResponse.from(user);
    expect(typeof r.id).toBe('number');
    expect(r.id).toBe(123);
  });

  it('profileImageUrl is null (not undefined) when missing — matches Spring null serialization', () => {
    const user = { id: '1', email: 'x', nickname: 'x', profileImageUrl: undefined } as unknown as User;
    const r = UserResponse.from(user);
    expect(r.profileImageUrl).toBeNull();
  });

  it('field shape matches Spring serialization keys exactly', () => {
    const user = { id: '1', email: 'x', nickname: 'x', profileImageUrl: null } as User;
    const r = UserResponse.from(user);
    expect(Object.keys(r).sort()).toEqual(['email', 'id', 'nickname', 'profileImageUrl']);
  });
});
