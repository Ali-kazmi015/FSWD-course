import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { CategoryEntity } from '../src/categories/entities/category.entity';
import { resetAndSeedTestDatabase } from '../src/database/seed-database';
import { applyTestEnv, restoreTestEnv, SavedTestEnv } from './test-db.helper';

describe('Step 5: CategoriesModule (PostgreSQL)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let savedEnv: SavedTestEnv;

  beforeAll(async () => {
    savedEnv = applyTestEnv();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await resetAndSeedTestDatabase(dataSource);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    restoreTestEnv(savedEnv);
  });

  async function loginAs(email: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'Campus123' })
      .expect(200);
    return res.body.data.accessToken;
  }

  it('public GET /api/categories returns active categories only without login', async () => {
    const res = await request(app.getHttpServer()).get('/api/categories').expect(200);
    expect(res.body.data.map((c: any) => c.name)).toEqual([
      'Electrical',
      'Plumbing',
      'IT Support',
      'Furniture',
    ]);
  });

  it('allows dispatcher to create, update, and deactivate categories while preserving historical data', async () => {
    const dispToken = await loginAs('dispatcher@campus.edu');

    const created = await request(app.getHttpServer())
      .post('/api/categories')
      .set('Authorization', `Bearer ${dispToken}`)
      .send({
        name: '  HVAC Systems  ',
        description: '  Air conditioning, heating, and classroom ventilation units.  ',
      })
      .expect(201);
    expect(created.body.data.name).toBe('HVAC Systems');
    expect(created.body.data.isActive).toBe(true);

    const newId = created.body.data.id;

    const updated = await request(app.getHttpServer())
      .patch(`/api/categories/${newId}`)
      .set('Authorization', `Bearer ${dispToken}`)
      .send({ name: 'Climate Control' })
      .expect(200);
    expect(updated.body.data.name).toBe('Climate Control');

    const deactivated = await request(app.getHttpServer())
      .patch(`/api/categories/${newId}/deactivate`)
      .set('Authorization', `Bearer ${dispToken}`)
      .expect(200);
    expect(deactivated.body.data.isActive).toBe(false);

    // Deactivated category no longer appears in public list, but still exists in PostgreSQL
    const publicList = await request(app.getHttpServer()).get('/api/categories').expect(200);
    expect(publicList.body.data.some((c: any) => c.id === newId)).toBe(false);

    const stored = await dataSource
      .getRepository(CategoryEntity)
      .findOneBy({ id: newId });
    expect(stored).not.toBeNull();
    expect(stored!.isActive).toBe(false);
  });

  it('rejects unauthenticated (401), requester, and technician (403) on dispatcher routes', async () => {
    const reqToken = await loginAs('alice@campus.edu');
    const techToken = await loginAs('tech.electric@campus.edu');

    await request(app.getHttpServer())
      .post('/api/categories')
      .send({ name: 'Security', description: 'Campus security gates and CCTV.' })
      .expect(401);

    for (const token of [reqToken, techToken]) {
      await request(app.getHttpServer())
        .post('/api/categories')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Security', description: 'Campus security gates and CCTV.' })
        .expect(403);

      await request(app.getHttpServer())
        .patch('/api/categories/1')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Renamed' })
        .expect(403);

      await request(app.getHttpServer())
        .patch('/api/categories/1/deactivate')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    }
  });

  it('rejects duplicate names case-insensitively (409), missing ID (404), unknown fields (400), and invalid IDs (400)', async () => {
    const dispToken = await loginAs('dispatcher@campus.edu');

    // Duplicate name with different casing on create and update
    await request(app.getHttpServer())
      .post('/api/categories')
      .set('Authorization', `Bearer ${dispToken}`)
      .send({ name: '  eLeCtRiCaL ', description: 'Duplicate electrical category test.' })
      .expect(409);

    await request(app.getHttpServer())
      .patch('/api/categories/2')
      .set('Authorization', `Bearer ${dispToken}`)
      .send({ name: 'ELECTRICAL' })
      .expect(409);

    // Unknown field and empty update body -> 400
    await request(app.getHttpServer())
      .post('/api/categories')
      .set('Authorization', `Bearer ${dispToken}`)
      .send({
        name: 'Painting',
        description: 'Wall painting and classroom maintenance.',
        extraField: true,
      })
      .expect(400);

    await request(app.getHttpServer())
      .patch('/api/categories/1')
      .set('Authorization', `Bearer ${dispToken}`)
      .send({})
      .expect(400);

    // Invalid route IDs -> 400
    for (const badId of ['abc', '1.5', '0', '-2']) {
      await request(app.getHttpServer())
        .patch(`/api/categories/${badId}`)
        .set('Authorization', `Bearer ${dispToken}`)
        .send({ name: 'Valid Name' })
        .expect(400);

      await request(app.getHttpServer())
        .patch(`/api/categories/${badId}/deactivate`)
        .set('Authorization', `Bearer ${dispToken}`)
        .expect(400);
    }

    // Missing category ID -> 404
    await request(app.getHttpServer())
      .patch('/api/categories/999')
      .set('Authorization', `Bearer ${dispToken}`)
      .send({ name: 'Valid Name' })
      .expect(404);

    await request(app.getHttpServer())
      .patch('/api/categories/999/deactivate')
      .set('Authorization', `Bearer ${dispToken}`)
      .expect(404);
  });
});
