import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Priority, RequestStatus } from '../src/common/enums';
import { resetAndSeedTestDatabase } from '../src/database/seed-database';
import { ServiceRequestEntity } from '../src/requests/entities/service-request.entity';
import { StatusHistoryEntity } from '../src/requests/entities/status-history.entity';
import { applyTestEnv, restoreTestEnv, SavedTestEnv } from './test-db.helper';

describe('Step 6: RequestsModule (PostgreSQL)', () => {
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

  function validPayload(overrides: Record<string, any> = {}) {
    return {
      title: 'Broken ceiling fan in Room 202',
      description: 'The ceiling fan spins very slowly and makes loud rattling noises.',
      categoryId: 1,
      building: 'CS Block',
      room: '202',
      priority: Priority.HIGH,
      ...overrides,
    };
  }

  it('creates a request with server-generated fields, initial history, and rejects missing/inactive categories', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const dispToken = await loginAs('dispatcher@campus.edu');

    const res = await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validPayload())
      .expect(201);

    const created = res.body.data;
    expect(created.id).toBe(5);
    expect(created.requesterId).toBe(1);
    expect(created.status).toBe(RequestStatus.OPEN);
    expect(created.assignedTechnicianId).toBeNull();
    expect(created.statusHistory).toHaveLength(1);
    expect(created.statusHistory[0].newStatus).toBe(RequestStatus.OPEN);

    // Missing category -> 404
    await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validPayload({ categoryId: 999 }))
      .expect(404);

    // Deactivated category -> 409
    await request(app.getHttpServer())
      .patch('/api/categories/2/deactivate')
      .set('Authorization', `Bearer ${dispToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validPayload({ categoryId: 2 }))
      .expect(409);
  });

  it('enforces requester ownership and role restrictions (403)', async () => {
    const bobToken = await loginAs('bob@campus.edu');
    const techToken = await loginAs('tech.electric@campus.edu');
    const dispToken = await loginAs('dispatcher@campus.edu');

    // Dispatcher cannot create requests
    await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${dispToken}`)
      .send(validPayload())
      .expect(403);

    // Request #1 belongs to Alice; Bob cannot view, edit, or cancel it
    await request(app.getHttpServer())
      .get('/api/requests/1')
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch('/api/requests/1')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ title: 'Unauthorized edit title' })
      .expect(403);

    await request(app.getHttpServer())
      .patch('/api/requests/1/cancel')
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(403);

    // Technician cannot assign jobs
    await request(app.getHttpServer())
      .patch('/api/requests/1/assign')
      .set('Authorization', `Bearer ${techToken}`)
      .send({ technicianId: 3 })
      .expect(403);
  });

  it('enforces the 5-active-request limit for requesters including competing Promise.all creates', async () => {
    const aliceToken = await loginAs('alice@campus.edu');

    // Alice starts with 2 active seeded requests (#1 OPEN, #2 ASSIGNED). Add 2 more -> 4 active.
    for (let i = 1; i <= 2; i++) {
      await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send(validPayload({ title: `Active request ${i}` }))
        .expect(201);
    }

    // Fire 3 concurrent creates; PostgreSQL transaction locks ensure only 1 succeeds (reaching 5), other 2 get 409
    const race = await Promise.all([
      request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send(validPayload({ title: 'Race create A' })),
      request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send(validPayload({ title: 'Race create B' })),
      request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send(validPayload({ title: 'Race create C' })),
    ]);

    expect(race.map((r) => r.status).sort()).toEqual([201, 409, 409]);

    // Cancelling OPEN request #1 frees 1 active slot
    await request(app.getHttpServer())
      .patch('/api/requests/1/cancel')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validPayload({ title: 'Allowed after cancel' }))
      .expect(201);
  });

  it('enforces technician eligibility, unsupported category (409), 3-active-job cap, and unassigned tech (403)', async () => {
    const bobToken = await loginAs('bob@campus.edu');
    const dispToken = await loginAs('dispatcher@campus.edu');
    const sanaToken = await loginAs('tech.it@campus.edu');

    // Unsupported category: Bilal (#4) only supports Plumbing (2), not Electrical (1)
    await request(app.getHttpServer())
      .patch('/api/requests/1/assign')
      .set('Authorization', `Bearer ${dispToken}`)
      .send({ technicianId: 4 })
      .expect(409);

    // Missing technician -> 404
    await request(app.getHttpServer())
      .patch('/api/requests/1/assign')
      .set('Authorization', `Bearer ${dispToken}`)
      .send({ technicianId: 999 })
      .expect(404);

    // Bilal (#4) already has 1 active job (#2). Create 3 Plumbing jobs for Bob and race-assign them to Bilal.
    const plumbingIds: number[] = [];
    for (let i = 1; i <= 3; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${bobToken}`)
        .send(validPayload({ categoryId: 2, title: `Plumbing leak ${i}` }))
        .expect(201);
      plumbingIds.push(res.body.data.id);
    }

    const assignRace = await Promise.all(
      plumbingIds.map((id) =>
        request(app.getHttpServer())
          .patch(`/api/requests/${id}/assign`)
          .set('Authorization', `Bearer ${dispToken}`)
          .send({ technicianId: 4 }),
      ),
    );
    expect(assignRace.map((r) => r.status).sort()).toEqual([200, 200, 409]);

    // Unassigned technician (Sana #5) cannot start Bilal's job (#2)
    await request(app.getHttpServer())
      .patch('/api/requests/2/start')
      .set('Authorization', `Bearer ${sanaToken}`)
      .expect(403);
  });

  it('runs full workflow through resolve, close, and reopen (clearing assignment and checking capacity)', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const dispToken = await loginAs('dispatcher@campus.edu');
    const usmanToken = await loginAs('tech.electric@campus.edu');

    // Edit while OPEN works
    await request(app.getHttpServer())
      .patch('/api/requests/1')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ priority: Priority.MEDIUM })
      .expect(200);

    // Assign (#1 OPEN -> ASSIGNED)
    await request(app.getHttpServer())
      .patch('/api/requests/1/assign')
      .set('Authorization', `Bearer ${dispToken}`)
      .send({ technicianId: 3 })
      .expect(200);

    // Edit and cancel after assignment rejected with 409
    await request(app.getHttpServer())
      .patch('/api/requests/1')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ title: 'Edited after assignment' })
      .expect(409);

    await request(app.getHttpServer())
      .patch('/api/requests/1/cancel')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(409);

    // Start (ASSIGNED -> IN_PROGRESS)
    await request(app.getHttpServer())
      .patch('/api/requests/1/start')
      .set('Authorization', `Bearer ${usmanToken}`)
      .expect(200);

    // Short resolution note rejected with 400
    await request(app.getHttpServer())
      .patch('/api/requests/1/resolve')
      .set('Authorization', `Bearer ${usmanToken}`)
      .send({ resolutionNote: 'Too short' })
      .expect(400);

    // Resolve (IN_PROGRESS -> RESOLVED)
    await request(app.getHttpServer())
      .patch('/api/requests/1/resolve')
      .set('Authorization', `Bearer ${usmanToken}`)
      .send({ resolutionNote: 'Replaced defective ballast and verified steady light.' })
      .expect(200);

    // Close (RESOLVED -> CLOSED)
    await request(app.getHttpServer())
      .patch('/api/requests/1/close')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    // Short reopen reason rejected with 400
    await request(app.getHttpServer())
      .patch('/api/requests/1/reopen')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ reason: 'Short' })
      .expect(400);

    // Reopen (CLOSED -> OPEN), clears assignment & preserves previous history
    const reopened = await request(app.getHttpServer())
      .patch('/api/requests/1/reopen')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ reason: 'Light started flickering again after ten minutes.' })
      .expect(200);

    expect(reopened.body.data.status).toBe(RequestStatus.OPEN);
    expect(reopened.body.data.assignedTechnicianId).toBeNull();
    expect(reopened.body.data.statusHistory).toHaveLength(6);

    // Reopen capacity limit: close request #1 again, fill Alice to 5 active requests, then try reopening #1 -> 409
    await request(app.getHttpServer())
      .patch('/api/requests/1/assign')
      .set('Authorization', `Bearer ${dispToken}`)
      .send({ technicianId: 3 })
      .expect(200);
    await request(app.getHttpServer())
      .patch('/api/requests/1/start')
      .set('Authorization', `Bearer ${usmanToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .patch('/api/requests/1/resolve')
      .set('Authorization', `Bearer ${usmanToken}`)
      .send({ resolutionNote: 'Reinstalled fixture wiring and tested power supply.' })
      .expect(200);
    await request(app.getHttpServer())
      .patch('/api/requests/1/close')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    // Alice currently has 1 active (#2). Add 4 more -> 5 active total.
    for (let i = 1; i <= 4; i++) {
      await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send(validPayload({ title: `Fill capacity ${i}` }))
        .expect(201);
    }

    await request(app.getHttpServer())
      .patch('/api/requests/1/reopen')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ reason: 'Trying to reopen while already at capacity limit.' })
      .expect(409);
  });

  it('rejects invalid transitions without altering request data or history', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const dispToken = await loginAs('dispatcher@campus.edu');
    const bilalToken = await loginAs('tech.plumbing@campus.edu');

    const requestRepo = dataSource.getRepository(ServiceRequestEntity);
    const historyRepo = dataSource.getRepository(StatusHistoryEntity);

    const beforeReq = await requestRepo.findOneBy({ id: 2 });
    const beforeHistory = await historyRepo.find({
      where: { requestId: 2 },
      order: { timestamp: 'ASC', id: 'ASC' },
    });

    // Request #2 is ASSIGNED to Bilal (#4); resolving before starting must fail with 409
    await request(app.getHttpServer())
      .patch('/api/requests/2/resolve')
      .set('Authorization', `Bearer ${bilalToken}`)
      .send({ resolutionNote: 'Attempting to resolve before starting work.' })
      .expect(409);

    // Closing an OPEN request (#1) must fail with 409
    await request(app.getHttpServer())
      .patch('/api/requests/1/close')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(409);

    // Reopening an OPEN request (#1) must fail with 409
    await request(app.getHttpServer())
      .patch('/api/requests/1/reopen')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ reason: 'Cannot reopen a request that is still open.' })
      .expect(409);

    // Assigning already-assigned request (#2) must fail with 409
    await request(app.getHttpServer())
      .patch('/api/requests/2/assign')
      .set('Authorization', `Bearer ${dispToken}`)
      .send({ technicianId: 4 })
      .expect(409);

    const afterReq = await requestRepo.findOneBy({ id: 2 });
    const afterHistory = await historyRepo.find({
      where: { requestId: 2 },
      order: { timestamp: 'ASC', id: 'ASC' },
    });

    expect(afterReq).toEqual(beforeReq);
    expect(afterHistory).toEqual(beforeHistory);
  });

  it('supports combined search, filters, sorting, pagination, user scoping, and rejects bad IDs/queries with 400', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const bobToken = await loginAs('bob@campus.edu');
    const dispToken = await loginAs('dispatcher@campus.edu');

    // User scoping before pagination: Alice only sees her 2 requests (#2 newest, #1 older)
    const aliceList = await request(app.getHttpServer())
      .get('/api/requests?page=1&limit=1')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(aliceList.body.data.pagination).toEqual({
      page: 1,
      limit: 1,
      totalItems: 2,
      totalPages: 2,
    });
    expect(aliceList.body.data.items[0].id).toBe(2);
    expect(aliceList.body.data.items.every((r: any) => r.requesterId === 1)).toBe(true);

    // Bob never sees Alice's requests
    const bobList = await request(app.getHttpServer())
      .get('/api/requests')
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(200);
    expect(bobList.body.data.items.every((r: any) => r.requesterId === 2)).toBe(true);

    // Combined filters as Dispatcher
    const filtered = await request(app.getHttpServer())
      .get('/api/requests?search=PROJECTOR&categoryId=3&status=IN_PROGRESS&priority=HIGH')
      .set('Authorization', `Bearer ${dispToken}`)
      .expect(200);
    expect(filtered.body.data.items).toHaveLength(1);
    expect(filtered.body.data.items[0].id).toBe(3);

    // Invalid IDs and query values -> 400
    for (const badId of ['abc', '1.5', '0', '-1']) {
      await request(app.getHttpServer())
        .get(`/api/requests/${badId}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(400);
    }

    for (const badQuery of [
      'page=1.5',
      'page=abc',
      'page=0',
      'limit=51',
      'categoryId=abc',
      'status=UNKNOWN',
      'priority=URGENT',
    ]) {
      await request(app.getHttpServer())
        .get(`/api/requests?${badQuery}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(400);
    }

    // Empty PATCH and prohibited fields -> 400
    await request(app.getHttpServer())
      .patch('/api/requests/1')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({})
      .expect(400);

    await request(app.getHttpServer())
      .patch('/api/requests/1')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ status: RequestStatus.CLOSED })
      .expect(400);
  });
});
