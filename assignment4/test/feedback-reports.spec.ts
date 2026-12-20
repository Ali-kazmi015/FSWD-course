import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Priority, RequestStatus } from '../src/common/enums';
import { resetAndSeedTestDatabase } from '../src/database/seed-database';
import { FeedbackEntity } from '../src/requests/entities/feedback.entity';
import { ServiceRequestEntity } from '../src/requests/entities/service-request.entity';
import { applyTestEnv, restoreTestEnv, SavedTestEnv } from './test-db.helper';

describe('Step 7: Feedback and Reports/Dashboard (PostgreSQL)', () => {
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

  it('allows feedback only after CLOSED, enforces ownership, and rejects duplicates', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const bobToken = await loginAs('bob@campus.edu');
    const usmanToken = await loginAs('tech.electric@campus.edu');
    const dispToken = await loginAs('dispatcher@campus.edu');

    // Early feedback on OPEN request (#1) -> 409
    await request(app.getHttpServer())
      .post('/api/requests/1/feedback')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ rating: 5 })
      .expect(409);

    // Move #1 through ASSIGNED -> IN_PROGRESS -> RESOLVED and verify early feedback still fails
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
      .send({ resolutionNote: 'Replaced electrical ballast and tested light.' })
      .expect(200);

    // Still RESOLVED (not CLOSED) -> 409
    await request(app.getHttpServer())
      .post('/api/requests/1/feedback')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ rating: 5 })
      .expect(409);

    // Close #1
    await request(app.getHttpServer())
      .patch('/api/requests/1/close')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    // Other requester / wrong role -> 403; missing request -> 404
    await request(app.getHttpServer())
      .post('/api/requests/1/feedback')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ rating: 5 })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/requests/1/feedback')
      .set('Authorization', `Bearer ${usmanToken}`)
      .send({ rating: 5 })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/requests/999/feedback')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ rating: 5 })
      .expect(404);

    // Valid feedback without optional comment -> 201
    const okRes = await request(app.getHttpServer())
      .post('/api/requests/1/feedback')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ rating: 4 })
      .expect(201);
    expect(okRes.body.data.rating).toBe(4);
    expect(okRes.body.data.technicianId).toBe(3);

    // Duplicate feedback -> 409
    await request(app.getHttpServer())
      .post('/api/requests/1/feedback')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ rating: 5 })
      .expect(409);
  });

  it('validates rating (integer 1-5) and comment max length (500)', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const dispToken = await loginAs('dispatcher@campus.edu');
    const usmanToken = await loginAs('tech.electric@campus.edu');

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
      .send({ resolutionNote: 'Replaced electrical ballast and tested light.' })
      .expect(200);
    await request(app.getHttpServer())
      .patch('/api/requests/1/close')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    for (const badRating of [0, 6, 3.5, 'good']) {
      await request(app.getHttpServer())
        .post('/api/requests/1/feedback')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ rating: badRating })
        .expect(400);
    }

    await request(app.getHttpServer())
      .post('/api/requests/1/feedback')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ rating: 5, comment: 'a'.repeat(501) })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/requests/1/feedback')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ rating: 5, comment: '     ' })
      .expect(400);
  });

  it('attributes feedback to the final repairing technician after reopen/reassignment and rounds averages to 2 decimals or null', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const dispToken = await loginAs('dispatcher@campus.edu');
    const usmanToken = await loginAs('tech.electric@campus.edu');
    const sanaToken = await loginAs('tech.it@campus.edu');

    // First repair of Request #1 (Electrical=1) by Usman (#3) -> close -> reopen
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
      .send({ resolutionNote: 'Replaced starter and checked classroom light.' })
      .expect(200);
    await request(app.getHttpServer())
      .patch('/api/requests/1/close')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .patch('/api/requests/1/reopen')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ reason: 'Light started flickering again after ten minutes.' })
      .expect(200);

    // Second repair of Request #1 by Sana (#5, supports Electrical=1) -> close
    await request(app.getHttpServer())
      .patch('/api/requests/1/assign')
      .set('Authorization', `Bearer ${dispToken}`)
      .send({ technicianId: 5 })
      .expect(200);
    await request(app.getHttpServer())
      .patch('/api/requests/1/start')
      .set('Authorization', `Bearer ${sanaToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .patch('/api/requests/1/resolve')
      .set('Authorization', `Bearer ${sanaToken}`)
      .send({ resolutionNote: 'Replaced entire ballast unit and wiring.' })
      .expect(200);
    await request(app.getHttpServer())
      .patch('/api/requests/1/close')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    // Feedback must go to Sana (#5), NOT Usman (#3)
    const fbRes = await request(app.getHttpServer())
      .post('/api/requests/1/feedback')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ rating: 4, comment: 'Sana fixed the issue permanently.' })
      .expect(201);
    expect(fbRes.body.data.technicianId).toBe(5);

    // Insert 2 additional real closed requests & feedbacks for Sana (#5): (4 + 5 + 4) / 3 = 4.33
    const reqRepo = dataSource.getRepository(ServiceRequestEntity);
    const fbRepo = dataSource.getRepository(FeedbackEntity);

    const closedReqA = await reqRepo.save(
      reqRepo.create({
        title: 'Closed IT repair A for rating average',
        description: 'Monitor HDMI port replaced and tested successfully in Lab 1.',
        categoryId: 3,
        building: 'Engineering Wing',
        room: '301',
        priority: Priority.LOW,
        requesterId: 1,
        status: RequestStatus.CLOSED,
        assignedTechnicianId: 5,
        resolvedByTechnicianId: 5,
      }),
    );

    const closedReqB = await reqRepo.save(
      reqRepo.create({
        title: 'Closed IT repair B for rating average',
        description: 'Classroom router restarted and Ethernet cable replaced.',
        categoryId: 3,
        building: 'Engineering Wing',
        room: '302',
        priority: Priority.LOW,
        requesterId: 2,
        status: RequestStatus.CLOSED,
        assignedTechnicianId: 5,
        resolvedByTechnicianId: 5,
      }),
    );

    await fbRepo.save([
      fbRepo.create({
        requestId: closedReqA.id,
        requesterId: 1,
        technicianId: 5,
        rating: 5,
        comment: null,
      }),
      fbRepo.create({
        requestId: closedReqB.id,
        requesterId: 2,
        technicianId: 5,
        rating: 4,
        comment: null,
      }),
    ]);

    const dispDash = await request(app.getHttpServer())
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${dispToken}`)
      .expect(200);

    const summaries = dispDash.body.data.technicianSummaries;
    const usman = summaries.find((t: any) => t.technicianId === 3);
    const bilal = summaries.find((t: any) => t.technicianId === 4);
    const sana = summaries.find((t: any) => t.technicianId === 5);

    expect(usman.feedbackCount).toBe(1); // Only the seeded feedback from Request #4
    expect(usman.averageRating).toBe(5);
    expect(bilal.feedbackCount).toBe(0);
    expect(bilal.averageRating).toBeNull();
    expect(sana.feedbackCount).toBe(3);
    expect(sana.averageRating).toBe(4.33);
  });

  it('returns properly scoped dashboards for all 3 roles without exposing passwords', async () => {
    await request(app.getHttpServer()).get('/api/dashboard').expect(401);

    const aliceToken = await loginAs('alice@campus.edu');
    const usmanToken = await loginAs('tech.electric@campus.edu');
    const dispToken = await loginAs('dispatcher@campus.edu');

    // Requester dashboard: Alice only sees her own 2 requests (#1 OPEN, #2 ASSIGNED)
    const reqDash = await request(app.getHttpServer())
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(reqDash.body.data.role).toBe('REQUESTER');
    expect(reqDash.body.data.totalRequests).toBe(2);
    expect(reqDash.body.data.countsByStatus[RequestStatus.OPEN]).toBe(1);
    expect(reqDash.body.data.countsByStatus[RequestStatus.ASSIGNED]).toBe(1);
    expect(reqDash.body.data.recentRequests.every((r: any) => r.requesterId === 1)).toBe(
      true,
    );

    // Technician dashboard: Usman (#3) has 1 CLOSED assigned job (#4) and 1 feedback (avg 5)
    const techDash = await request(app.getHttpServer())
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${usmanToken}`)
      .expect(200);
    expect(techDash.body.data.role).toBe('TECHNICIAN');
    expect(techDash.body.data.activeJobs).toBe(0);
    expect(techDash.body.data.countsByStatus[RequestStatus.CLOSED]).toBe(1);
    expect(techDash.body.data.feedbackCount).toBe(1);
    expect(techDash.body.data.averageRating).toBe(5);

    // Dispatcher dashboard: system-wide totals, unassigned OPEN (#1), and no passwordHash
    const dispDash = await request(app.getHttpServer())
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${dispToken}`)
      .expect(200);
    expect(dispDash.body.data.role).toBe('DISPATCHER');
    expect(dispDash.body.data.totalRequests).toBe(4);
    expect(dispDash.body.data.unassignedOpenCount).toBe(1);
    expect(dispDash.body.data.unassignedOpenRequests[0].id).toBe(1);
    expect(JSON.stringify(dispDash.body.data)).not.toContain('passwordHash');
  });
});
