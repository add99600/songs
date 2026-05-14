import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { AuthService, GoogleProfile } from './auth.service';
import { User } from './entities/user.entity';

function makeRepo(): jest.Mocked<Repository<User>> {
  return {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  } as unknown as jest.Mocked<Repository<User>>;
}

const baseProfile: GoogleProfile = {
  sub: 'google-sub-123',
  email: 'alice@example.com',
  name: 'Alice',
  picture: 'https://pic/a.jpg',
};

describe('AuthService.upsertGoogleUser', () => {
  it('creates a new user when (provider, subject) lookup fails', async () => {
    const repo = makeRepo();
    repo.findOne.mockResolvedValue(null);
    repo.create.mockImplementation((entity) => entity as User);
    repo.save.mockImplementation(async (entity) =>
      Object.assign({ id: '42', createdAt: new Date(), updatedAt: new Date() }, entity) as User,
    );

    const svc = new AuthService(repo);
    const user = await svc.upsertGoogleUser(baseProfile);

    expect(repo.findOne).toHaveBeenCalledWith({
      where: { oauthProvider: 'google', oauthSubject: 'google-sub-123' },
    });
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        oauthProvider: 'google',
        oauthSubject: 'google-sub-123',
        email: 'alice@example.com',
        nickname: 'Alice',
        profileImageUrl: 'https://pic/a.jpg',
      }),
    );
    expect(user.id).toBe('42');
  });

  it('uses email as nickname fallback when name is missing', async () => {
    const repo = makeRepo();
    repo.findOne.mockResolvedValue(null);
    let captured: Partial<User> | undefined;
    repo.create.mockImplementation((entity) => {
      captured = entity as Partial<User>;
      return entity as User;
    });
    repo.save.mockResolvedValue({ id: '1' } as User);

    const svc = new AuthService(repo);
    await svc.upsertGoogleUser({ sub: 's', email: 'bob@x.com' });

    expect(captured?.nickname).toBe('bob@x.com');
    expect(captured?.profileImageUrl).toBeNull();
  });

  it('updates nickname when Google profile shows a different name', async () => {
    const repo = makeRepo();
    const existing: User = {
      id: '7',
      oauthProvider: 'google',
      oauthSubject: 'google-sub-123',
      email: 'alice@example.com',
      nickname: 'OldName',
      profileImageUrl: 'https://pic/a.jpg',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    repo.findOne.mockResolvedValue(existing);
    repo.save.mockImplementation(async (e) => e as User);

    const svc = new AuthService(repo);
    await svc.upsertGoogleUser({ ...baseProfile, name: 'NewName' });

    expect(existing.nickname).toBe('NewName');
    expect(repo.save).toHaveBeenCalledWith(existing);
  });

  it('does NOT save when neither nickname nor picture changed', async () => {
    const repo = makeRepo();
    const existing: User = {
      id: '7',
      oauthProvider: 'google',
      oauthSubject: 'google-sub-123',
      email: 'alice@example.com',
      nickname: 'Alice',
      profileImageUrl: 'https://pic/a.jpg',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    repo.findOne.mockResolvedValue(existing);

    const svc = new AuthService(repo);
    await svc.upsertGoogleUser(baseProfile);

    expect(repo.save).not.toHaveBeenCalled();
  });
});

describe('AuthService.findById', () => {
  it('returns user when present', async () => {
    const repo = makeRepo();
    const user = { id: '5', email: 'a@b.com', nickname: 'A', oauthProvider: 'google' } as User;
    repo.findOne.mockResolvedValue(user);

    const svc = new AuthService(repo);
    expect(await svc.findById(5)).toBe(user);
    expect(repo.findOne).toHaveBeenCalledWith({ where: { id: '5' } });
  });

  it('throws NotFoundException when missing', async () => {
    const repo = makeRepo();
    repo.findOne.mockResolvedValue(null);

    const svc = new AuthService(repo);
    await expect(svc.findById(999)).rejects.toBeInstanceOf(NotFoundException);
  });
});
