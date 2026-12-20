import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { CategoriesService } from '../src/categories/categories.service';
import { CategoryEntity } from '../src/categories/entities/category.entity';
import { UserRole } from '../src/common/enums';
import { resetAndSeedTestDatabase, seedDatabase } from '../src/database/seed-database';
import { UserEntity } from '../src/users/entities/user.entity';
import { applyTestEnv, restoreTestEnv, SavedTestEnv } from './test-db.helper';

describe('PostgreSQL Connection, Idempotent Seeding, and Repository DI Replacement', () => {
  let savedEnv: SavedTestEnv;

  beforeAll(() => {
    savedEnv = applyTestEnv();
  });

  afterAll(() => {
    restoreTestEnv(savedEnv);
  });

  it('connects to PostgreSQL via TypeORM and runs idempotent seed data', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    await moduleRef.init();
    const dataSource = moduleRef.get(DataSource);

    try {
      const connRows = await dataSource.query(
        'SELECT current_database() AS db, current_user AS usr, pg_backend_pid() AS pid',
      );
      expect(connRows[0].db).toBe('FixFlowDB_test');

      await resetAndSeedTestDatabase(dataSource);
      // Run seed a second time to verify idempotency (no duplicates or errors)
      const summary = await seedDatabase(dataSource);

      expect(summary.usersCount).toBe(6);
      expect(summary.categoriesCount).toBe(4);
      expect(summary.requestsCount).toBe(4);
      expect(summary.feedbacksCount).toBe(1);

      expect(summary.categories.map((c) => c.name)).toEqual([
        'Electrical',
        'Plumbing',
        'IT Support',
        'Furniture',
      ]);

      const users = await dataSource.getRepository(UserEntity).find();
      expect(users.filter((u) => u.role === UserRole.REQUESTER)).toHaveLength(2);
      expect(users.filter((u) => u.role === UserRole.TECHNICIAN)).toHaveLength(3);
      expect(users.filter((u) => u.role === UserRole.DISPATCHER)).toHaveLength(1);

      for (const user of users) {
        expect(user.passwordHash).not.toBe('Campus123');
        expect(user.passwordHash.startsWith('$2')).toBe(true);
        expect(bcrypt.compareSync('Campus123', user.passwordHash)).toBe(true);
      }
    } finally {
      await moduleRef.close();
    }
  });

  it('allows overriding CategoryEntity repository in CategoriesService without changing service code', async () => {
    const fakeCategoryRepo = {
      find: jest.fn().mockResolvedValue([
        {
          id: 99,
          name: 'Mocked Lab Category',
          description: 'Returned from controlled repository mock.',
          isActive: true,
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        CategoriesService,
        {
          provide: getRepositoryToken(CategoryEntity),
          useValue: fakeCategoryRepo,
        },
      ],
    }).compile();

    const categoriesService = moduleRef.get(CategoriesService);
    const active = await categoriesService.listActive();

    expect(fakeCategoryRepo.find).toHaveBeenCalledTimes(1);
    expect(active).toHaveLength(1);
    expect(active[0].name).toBe('Mocked Lab Category');
  });
});
