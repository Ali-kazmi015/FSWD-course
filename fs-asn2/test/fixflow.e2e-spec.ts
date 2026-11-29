import { INestApplication, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Priority } from '../src/common/enums/priority.enum';
import { RequestStatus } from '../src/common/enums/request-status.enum';
import { FIXFLOW_STORE } from '../src/storage/storage.constants';
import { FixFlowStore } from '../src/storage/storage.interface';

describe('FixFlow API (All Acceptance Scenarios)', () => {
  let app: INestApplication;
  let store: FixFlowStore;
  let jwtService: JwtService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    store = app.get<FixFlowStore>(FIXFLOW_STORE);
    jwtService = app.get<JwtService>(JwtService);
  });

  beforeEach(() => {
    store.resetAndSeed();
  });

  afterAll(async () => {
    await app.close();
  });

  async function loginAs(email: string, password = 'Campus123'): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);
    return res.body.data.accessToken;
  }

  function validRequestPayload(overrides: Record<string, any> = {}) {
    return {
      title: 'Broken AC unit in Room 202',
      description: 'The air conditioning unit is blowing warm air and leaking water.',
      categoryId: 1,
      building: 'Main Block',
      room: '202',
      priority: Priority.HIGH,
      ...overrides,
    };
  }

  it('1-4. handles registration, login, duplicate email, wrong password, and role escalation rejection', async () => {
    // 1. Successful registration (always creates REQUESTER, never exposes passwordHash)
    const regRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: '  Zainab Raza  ',
        email: '  ZAINAB@Campus.Edu  ',
        password: 'Password1',
      })
      .expect(201);

    expect(regRes.body.success).toBe(true);
    expect(regRes.body.data.user.role).toBe('REQUESTER');
    expect(regRes.body.data.user.email).toBe('zainab@campus.edu');
    expect(regRes.body.data.user.fullName).toBe('Zainab Raza');
    expect(regRes.body.data.user.passwordHash).toBeUndefined();
    expect(regRes.body.data.user.password).toBeUndefined();
    expect(regRes.body.data.accessToken).toBeDefined();

    // Successful login
    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'ZAINAB@campus.edu', password: 'Password1' })
      .expect(200);
    expect(loginRes.body.data.accessToken).toBeDefined();

    // 2. Duplicate email rejection (case-insensitive)
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Another User',
        email: 'zainab@CAMPUS.edu',
        password: 'Password1',
      })
      .expect(409);

    // 3. Incorrect password rejection
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'zainab@campus.edu', password: 'WrongPassword1' })
      .expect(401);

    // 4. Attempted role escalation rejection
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Hacker User',
        email: 'hacker@campus.edu',
        password: 'Password1',
        role: 'DISPATCHER',
      })
      .expect(400);
  });

  it('5. rejects missing, invalid, and expired JWT tokens with 401', async () => {
    // Missing token
    await request(app.getHttpServer()).get('/api/categories').expect(401);

    // Invalid token
    await request(app.getHttpServer())
      .get('/api/categories')
      .set('Authorization', 'Bearer not-a-valid-jwt')
      .expect(401);

    // Expired token
    const expiredToken = jwtService.sign(
      { sub: 1, email: 'alice@campus.edu', role: 'REQUESTER' },
      { secret: process.env.JWT_SECRET || 'fixflow-demo-secret', expiresIn: '-10s' },
    );
    await request(app.getHttpServer())
      .get('/api/categories')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);
  });

  it('6-7. enforces cross-role RBAC and request ownership restrictions with 403', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const bobToken = await loginAs('bob@campus.edu');
    const techToken = await loginAs('tech.electric@campus.edu');
    const dispatcherToken = await loginAs('dispatcher@campus.edu');

    // Cross-role rejections
    await request(app.getHttpServer())
      .post('/api/categories')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'HVAC', description: 'Heating and ventilation repairs.' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/requests/1/assign')
      .set('Authorization', `Bearer ${techToken}`)
      .send({ technicianId: 3 })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .send(validRequestPayload())
      .expect(403);

    // Ownership checks: Request #1 belongs to Alice; Bob cannot view, edit, or cancel it
    await request(app.getHttpServer())
      .get('/api/requests/1')
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch('/api/requests/1')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ title: 'Attempted unauthorized edit' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/requests/1/cancel')
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(403);
  });

  it('8-10. executes full OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED workflow, feedback, and dashboards', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const dispatcherToken = await loginAs('dispatcher@campus.edu');
    const techToken = await loginAs('tech.electric@campus.edu');

    // Create request
    const createRes = await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validRequestPayload())
      .expect(201);
    const reqId = createRes.body.data.id;
    expect(createRes.body.data.status).toBe(RequestStatus.OPEN);

    // Assign to Usman (id=3, supports Electrical=1)
    const assignRes = await request(app.getHttpServer())
      .post(`/api/requests/${reqId}/assign`)
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .send({ technicianId: 3 })
      .expect(200);
    expect(assignRes.body.data.status).toBe(RequestStatus.ASSIGNED);

    // Start
    const startRes = await request(app.getHttpServer())
      .post(`/api/requests/${reqId}/start`)
      .set('Authorization', `Bearer ${techToken}`)
      .expect(200);
    expect(startRes.body.data.status).toBe(RequestStatus.IN_PROGRESS);

    // Resolve
    const resolveRes = await request(app.getHttpServer())
      .post(`/api/requests/${reqId}/resolve`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ resolutionNote: 'Replaced faulty compressor relay and tested cooling.' })
      .expect(200);
    expect(resolveRes.body.data.status).toBe(RequestStatus.RESOLVED);

    // Close
    const closeRes = await request(app.getHttpServer())
      .post(`/api/requests/${reqId}/close`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(closeRes.body.data.status).toBe(RequestStatus.CLOSED);
    expect(closeRes.body.data.statusHistory).toHaveLength(5);

    // Submit feedback
    const fbRes = await request(app.getHttpServer())
      .post(`/api/requests/${reqId}/feedback`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ rating: 4, comment: 'Fixed promptly and works well.' })
      .expect(201);
    expect(fbRes.body.data.technicianId).toBe(3);

    // Dashboard counts for all 3 roles
    const reqDash = await request(app.getHttpServer())
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(reqDash.body.data.role).toBe('REQUESTER');
    expect(reqDash.body.data.totalRequests).toBe(3); // Seeded #1, #2 + new request

    const techDash = await request(app.getHttpServer())
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${techToken}`)
      .expect(200);
    expect(techDash.body.data.role).toBe('TECHNICIAN');
    expect(techDash.body.data.countsByStatus.CLOSED).toBe(2);

    const dispDash = await request(app.getHttpServer())
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .expect(200);
    expect(dispDash.body.data.role).toBe('DISPATCHER');
    expect(dispDash.body.data.totalRequests).toBe(5);
  });

  it('11-15. rejects invalid description, unknown/prohibited fields, malformed route IDs, invalid enums, and invalid pagination', async () => {
    const aliceToken = await loginAs('alice@campus.edu');

    // 11. Invalid description (short & whitespace-only)
    await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validRequestPayload({ description: 'Too short' }))
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validRequestPayload({ description: '                         ' }))
      .expect(400);

    // 12. Unknown / prohibited fields
    await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validRequestPayload({ extraField: 'not allowed' }))
      .expect(400);

    await request(app.getHttpServer())
      .patch('/api/requests/1')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ status: RequestStatus.CLOSED })
      .expect(400);

    await request(app.getHttpServer())
      .patch('/api/requests/1')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({})
      .expect(400);

    // 13. Malformed route IDs
    for (const badId of ['abc', '1.5', '0', '-3', '12abc']) {
      await request(app.getHttpServer())
        .get(`/api/requests/${badId}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(400);
    }

    // 14. Invalid enum values
    await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validRequestPayload({ priority: 'URGENT' }))
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/requests?status=INVALID_STATUS')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(400);

    // 15. Invalid pagination values
    for (const badQuery of ['page=1.5', 'page=abc', 'page=0', 'limit=51', 'limit=-1']) {
      await request(app.getHttpServer())
        .get(`/api/requests?${badQuery}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(400);
    }
  });

  it('16-21. enforces active caps, unsupported category, workflow order, assignment checks, and post-assignment locks', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const dispatcherToken = await loginAs('dispatcher@campus.edu');
    const electricTechToken = await loginAs('tech.electric@campus.edu');
    const itTechToken = await loginAs('tech.it@campus.edu');

    // 16. Alice has 2 active seeded requests (#1 OPEN, #2 ASSIGNED). Add 3 more -> 5 active total.
    for (let i = 1; i <= 3; i++) {
      await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send(validRequestPayload({ title: `Extra active request ${i}` }))
        .expect(201);
    }

    // 6th active request must be rejected with 409
    await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validRequestPayload({ title: 'Sixth active request rejected' }))
      .expect(409);

    // Cancelling one OPEN request (#1) frees a slot so a new one succeeds
    await request(app.getHttpServer())
      .post('/api/requests/1/cancel')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validRequestPayload({ title: 'Allowed after cancel' }))
      .expect(201);

    // 17. Usman (id=3) supports Electrical (1). Give him 3 active jobs; 4th must fail with 409.
    const createdIds: number[] = [];
    const bobToken = await loginAs('bob@campus.edu');
    for (let i = 1; i <= 4; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${bobToken}`)
        .send(validRequestPayload({ title: `Bob electrical job ${i}` }))
        .expect(201);
      createdIds.push(res.body.data.id);
    }

    for (let i = 0; i < 3; i++) {
      await request(app.getHttpServer())
        .post(`/api/requests/${createdIds[i]}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 3 })
        .expect(200);
    }

    await request(app.getHttpServer())
      .post(`/api/requests/${createdIds[3]}/assign`)
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .send({ technicianId: 3 })
      .expect(409);

    // 18. Unsupported category assignment (Bilal id=4 only supports Plumbing=2, not Electrical=1)
    await request(app.getHttpServer())
      .post(`/api/requests/${createdIds[3]}/assign`)
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .send({ technicianId: 4 })
      .expect(409);

    // 19. Resolve before starting rejection (createdIds[0] is ASSIGNED, not IN_PROGRESS)
    await request(app.getHttpServer())
      .post(`/api/requests/${createdIds[0]}/resolve`)
      .set('Authorization', `Bearer ${electricTechToken}`)
      .send({ resolutionNote: 'Attempting to resolve before starting work.' })
      .expect(409);

    // 20. Unassigned technician rejection (Sana id=5 tries to start Usman's job)
    await request(app.getHttpServer())
      .post(`/api/requests/${createdIds[0]}/start`)
      .set('Authorization', `Bearer ${itTechToken}`)
      .expect(403);

    // 21. Editing and cancellation after assignment rejection (Request #2 is Alice's ASSIGNED request)
    await request(app.getHttpServer())
      .patch('/api/requests/2')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ title: 'Updated title after assign' })
      .expect(409);

    await request(app.getHttpServer())
      .post('/api/requests/2/cancel')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(409);
  });

  it('22-28. handles reopening, assignment clearing, history retention, reopen limit, feedback rules, and technician rating attribution', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const dispatcherToken = await loginAs('dispatcher@campus.edu');
    const electricTechToken = await loginAs('tech.electric@campus.edu');
    const sanaTechToken = await loginAs('tech.it@campus.edu');

    // Request #1 (Electrical=1) is OPEN for Alice -> assign to Usman (3) -> start -> resolve
    await request(app.getHttpServer())
      .post('/api/requests/1/assign')
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .send({ technicianId: 3 })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/requests/1/start')
      .set('Authorization', `Bearer ${electricTechToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/requests/1/resolve')
      .set('Authorization', `Bearer ${electricTechToken}`)
      .send({ resolutionNote: 'Replaced light starter and tested flicker.' })
      .expect(200);

    // 26. Early feedback on RESOLVED (not CLOSED) rejected with 409
    await request(app.getHttpServer())
      .post('/api/requests/1/feedback')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ rating: 5 })
      .expect(409);

    // 22-24. Reopen with reason -> clears assignment, sets OPEN, preserves previous history
    const reopenRes = await request(app.getHttpServer())
      .post('/api/requests/1/reopen')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ reason: 'Light started flickering again after ten minutes.' })
      .expect(200);

    expect(reopenRes.body.data.status).toBe(RequestStatus.OPEN);
    expect(reopenRes.body.data.assignedTechnicianId).toBeNull();
    expect(reopenRes.body.data.statusHistory).toHaveLength(5);

    // Reassign reopened request to Sana (id=5, also supports Electrical=1), resolve & close
    await request(app.getHttpServer())
      .post('/api/requests/1/assign')
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .send({ technicianId: 5 })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/requests/1/start')
      .set('Authorization', `Bearer ${sanaTechToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/requests/1/resolve')
      .set('Authorization', `Bearer ${sanaTechToken}`)
      .send({ resolutionNote: 'Replaced entire ballast assembly permanently.' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/requests/1/close')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    // 27-28. Feedback attributes to Sana (id=5), NOT Usman (id=3); duplicate rejected
    const fbRes = await request(app.getHttpServer())
      .post('/api/requests/1/feedback')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ rating: 4, comment: 'Sana fixed the root cause properly.' })
      .expect(201);
    expect(fbRes.body.data.technicianId).toBe(5);

    await request(app.getHttpServer())
      .post('/api/requests/1/feedback')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ rating: 5 })
      .expect(409);

    // Add two more feedbacks for Sana via direct store records or requests to verify 2-decimal rounding & null rating
    store.createFeedback({
      requestId: 901,
      requesterId: 1,
      technicianId: 5,
      rating: 5,
    });
    store.createFeedback({
      requestId: 902,
      requesterId: 2,
      technicianId: 5,
      rating: 4,
    });

    const dashRes = await request(app.getHttpServer())
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .expect(200);

    const workloads = dashRes.body.data.technicianWorkloads;
    const usman = workloads.find((t: any) => t.technicianId === 3);
    const bilal = workloads.find((t: any) => t.technicianId === 4);
    const sana = workloads.find((t: any) => t.technicianId === 5);

    expect(usman.feedbackCount).toBe(1);
    expect(usman.averageRating).toBe(5);
    expect(bilal.feedbackCount).toBe(0);
    expect(bilal.averageRating).toBeNull();
    expect(sana.feedbackCount).toBe(3);
    expect(sana.averageRating).toBe(4.33); // (4 + 5 + 4) / 3 = 4.33

    // 25. Reopen limit rejection: create a RESOLVED request for Bob who already has 5 other active requests
    const bobResolved = store.createRequest({
      title: 'Bob resolved request for reopen cap test',
      description: 'Testing reopen capacity rejection when five other active exist.',
      categoryId: 1,
      building: 'Block A',
      room: '10',
      priority: Priority.LOW,
      requesterId: 2,
      status: RequestStatus.RESOLVED,
      assignedTechnicianId: 3,
      resolvedByTechnicianId: 3,
      statusHistory: [
        {
          oldStatus: null,
          newStatus: RequestStatus.OPEN,
          actorId: 2,
          timestamp: new Date().toISOString(),
        },
      ],
    });
    // Bob already has #3 (IN_PROGRESS). Add 4 more active requests so he has 5 OTHER active requests.
    for (let i = 1; i <= 4; i++) {
      store.createRequest({
        title: `Bob active request ${i}`,
        description: 'Active request occupying requester capacity slot.',
        categoryId: 1,
        building: 'Block A',
        room: `${i}`,
        priority: Priority.LOW,
        requesterId: 2,
        status: RequestStatus.OPEN,
        assignedTechnicianId: null,
        resolvedByTechnicianId: null,
        statusHistory: [],
      });
    }

    const bobToken = await loginAs('bob@campus.edu');
    await request(app.getHttpServer())
      .post(`/api/requests/${bobResolved.id}/reopen`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ reason: 'Still not working properly after initial repair.' })
      .expect(409);
  });

  it('29-32. supports combined search/filters/pagination, user scoping, category deactivation, and seed reset', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const dispatcherToken = await loginAs('dispatcher@campus.edu');
    const techToken = await loginAs('tech.plumbing@campus.edu');

    // 29 & 30. User-specific scoping BEFORE pagination
    const aliceList = await request(app.getHttpServer())
      .get('/api/requests?page=1&limit=1')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(aliceList.body.data.pagination.totalItems).toBe(2);
    expect(aliceList.body.data.pagination.totalPages).toBe(2);
    expect(aliceList.body.data.items).toHaveLength(1);
    expect(aliceList.body.data.items[0].id).toBe(2); // Newest first (#2 created after #1)

    const techList = await request(app.getHttpServer())
      .get('/api/requests')
      .set('Authorization', `Bearer ${techToken}`)
      .expect(200);
    expect(techList.body.data.items.every((r: any) => r.assignedTechnicianId === 4)).toBe(true);

    // Combined search + category + status + priority filter as dispatcher
    const filtered = await request(app.getHttpServer())
      .get('/api/requests?search=projector&categoryId=3&status=IN_PROGRESS&priority=HIGH')
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .expect(200);
    expect(filtered.body.data.items).toHaveLength(1);
    expect(filtered.body.data.items[0].id).toBe(3);

    // 31. Category deactivation: deactivate Plumbing (id=2)
    await request(app.getHttpServer())
      .patch('/api/categories/2')
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .send({ isActive: false })
      .expect(200);

    // Active category list excludes Plumbing
    const catsRes = await request(app.getHttpServer())
      .get('/api/categories')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(catsRes.body.data.some((c: any) => c.id === 2)).toBe(false);

    // New request for deactivated category fails with 409
    await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validRequestPayload({ categoryId: 2 }))
      .expect(409);

    // Existing historical request #2 (Plumbing) remains intact
    const existingReq = await request(app.getHttpServer())
      .get('/api/requests/2')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(existingReq.body.data.category.id).toBe(2);

    // 32. Seed data reset
    store.resetAndSeed();
    expect(store.getCategories().every((c) => c.isActive)).toBe(true);
    expect(store.getRequests()).toHaveLength(4);
  });

  it('33-35. sets X-Request-Id header, wraps success responses only, and logs 201, 401, and 400 without secrets', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const logSpy = jest.spyOn(Logger.prototype, 'log');

    // Success (201)
    const okRes = await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validRequestPayload())
      .expect(201);

    expect(okRes.headers['x-request-id']).toBeDefined();
    expect(okRes.body.success).toBe(true);
    expect(okRes.body.requestId).toBe(okRes.headers['x-request-id']);
    expect(okRes.body.data.id).toBeDefined();

    // Auth failure (401) - must NOT be wrapped in { success: true }
    const unauthRes = await request(app.getHttpServer())
      .post('/api/requests')
      .send(validRequestPayload())
      .expect(401);
    expect(unauthRes.headers['x-request-id']).toBeDefined();
    expect(unauthRes.body.success).toBeUndefined();
    expect(unauthRes.body.statusCode).toBe(401);

    // Validation failure (400) - must NOT be wrapped in { success: true }
    const badRes = await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(validRequestPayload({ title: 'No' }))
      .expect(400);
    expect(badRes.headers['x-request-id']).toBeDefined();
    expect(badRes.body.success).toBeUndefined();
    expect(badRes.body.statusCode).toBe(400);

    const loggedText = logSpy.mock.calls.map((c) => String(c[0])).join('\n');
    expect(loggedText).toContain('POST /api/requests 201');
    expect(loggedText).toContain('POST /api/requests 401');
    expect(loggedText).toContain('POST /api/requests 400');
    expect(loggedText).not.toContain(aliceToken);
    expect(loggedText).not.toContain('Campus123');
    logSpy.mockRestore();
  });

  it('37-38. enforces capacity under competing Promise.all requests and leaves failed actions with zero side effects', async () => {
    const aliceToken = await loginAs('alice@campus.edu');
    const dispatcherToken = await loginAs('dispatcher@campus.edu');

    // Alice has 2 active requests; create 2 more -> 4 active (1 slot left)
    for (let i = 1; i <= 2; i++) {
      await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send(validRequestPayload({ title: `Pre-race request ${i}` }))
        .expect(201);
    }

    // Fire 3 competing creation requests simultaneously; only 1 may succeed
    const createRace = await Promise.all([
      request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send(validRequestPayload({ title: 'Competing create A' })),
      request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send(validRequestPayload({ title: 'Competing create B' })),
      request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send(validRequestPayload({ title: 'Competing create C' })),
    ]);

    const createStatuses = createRace.map((r) => r.status).sort();
    expect(createStatuses).toEqual([201, 409, 409]);

    // Competing assignment race: Bilal (id=4) supports Plumbing (2) and has 1 active job (#2).
    // Create 3 Plumbing requests for Bob and try assigning all 3 concurrently (max is 3 -> 2 succeed, 1 gets 409).
    const bobToken = await loginAs('bob@campus.edu');
    const plumbingIds: number[] = [];
    for (let i = 1; i <= 3; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${bobToken}`)
        .send(validRequestPayload({ categoryId: 2, title: `Plumbing job ${i}` }))
        .expect(201);
      plumbingIds.push(res.body.data.id);
    }

    const assignRace = await Promise.all(
      plumbingIds.map((id) =>
        request(app.getHttpServer())
          .post(`/api/requests/${id}/assign`)
          .set('Authorization', `Bearer ${dispatcherToken}`)
          .send({ technicianId: 4 }),
      ),
    );
    const assignStatuses = assignRace.map((r) => r.status).sort();
    expect(assignStatuses).toEqual([200, 200, 409]);

    // 38. Failed operations do NOT modify request data, assignment, or statusHistory
    const req1Before = JSON.parse(JSON.stringify(store.findRequestById(1)));
    await request(app.getHttpServer())
      .post('/api/requests/1/resolve')
      .set('Authorization', `Bearer ${await loginAs('tech.electric@campus.edu')}`)
      .send({ resolutionNote: 'Invalid resolve attempt on OPEN request.' })
      .expect(403); // Forbidden because not assigned

    await request(app.getHttpServer())
      .post('/api/requests/1/assign')
      .set('Authorization', `Bearer ${dispatcherToken}`)
      .send({ technicianId: 4 }) // Unsupported category -> 409
      .expect(409);

    const req1After = store.findRequestById(1);
    expect(req1After).toEqual(req1Before);
  });
});
