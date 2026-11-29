import { Test } from '@nestjs/testing';
import { CategoriesService } from '../src/categories/categories.service';
import { Priority } from '../src/common/enums/priority.enum';
import { RequestStatus } from '../src/common/enums/request-status.enum';
import { Role } from '../src/common/enums/role.enum';
import { RequestsService } from '../src/requests/requests.service';
import { FIXFLOW_STORE } from '../src/storage/storage.constants';
import {
  CategoryRecord,
  FeedbackRecord,
  FixFlowStore,
  ServiceRequestRecord,
  UserRecord,
} from '../src/storage/storage.interface';

// Scenario 36: A second minimal fake storage implementation swapped in via NestJS DI
// without modifying CategoriesService or RequestsService code.
class FakeFixFlowStore implements FixFlowStore {
  private users: UserRecord[] = [
    {
      id: 99,
      fullName: 'Fake Requester',
      email: 'fake@campus.edu',
      passwordHash: 'hash',
      role: Role.REQUESTER,
      supportedCategoryIds: [],
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  private categories: CategoryRecord[] = [
    {
      id: 10,
      name: 'Fake Lab Equipment',
      description: 'Test category provided by FakeFixFlowStore.',
      isActive: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  private requests: ServiceRequestRecord[] = [];
  private feedbacks: FeedbackRecord[] = [];
  private nextRequestId = 100;

  getUsers() {
    return this.users;
  }
  findUserById(id: number) {
    return this.users.find((u) => u.id === id);
  }
  findUserByEmail(email: string) {
    return this.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }
  createUser(input: Omit<UserRecord, 'id' | 'createdAt'>): UserRecord {
    const record = { ...input, id: 100, createdAt: new Date().toISOString() };
    this.users.push(record);
    return record;
  }

  getCategories() {
    return this.categories;
  }
  findCategoryById(id: number) {
    return this.categories.find((c) => c.id === id);
  }
  findCategoryByName(name: string) {
    return this.categories.find((c) => c.name.toLowerCase() === name.toLowerCase());
  }
  createCategory(
    input: Omit<CategoryRecord, 'id' | 'createdAt' | 'updatedAt'>,
  ): CategoryRecord {
    const now = new Date().toISOString();
    const record = { ...input, id: 11, createdAt: now, updatedAt: now };
    this.categories.push(record);
    return record;
  }
  updateCategory(id: number, updates: Partial<CategoryRecord>) {
    const cat = this.findCategoryById(id);
    if (!cat) return undefined;
    Object.assign(cat, updates);
    return cat;
  }

  getRequests() {
    return this.requests;
  }
  findRequestById(id: number) {
    return this.requests.find((r) => r.id === id);
  }
  createRequest(
    input: Omit<ServiceRequestRecord, 'id' | 'createdAt' | 'updatedAt'>,
  ): ServiceRequestRecord {
    const now = new Date().toISOString();
    const record: ServiceRequestRecord = {
      ...input,
      id: this.nextRequestId++,
      createdAt: now,
      updatedAt: now,
    };
    this.requests.push(record);
    return record;
  }
  updateRequest(id: number, updates: Partial<ServiceRequestRecord>) {
    const req = this.findRequestById(id);
    if (!req) return undefined;
    Object.assign(req, updates);
    return req;
  }

  getFeedbacks() {
    return this.feedbacks;
  }
  findFeedbackByRequestId(requestId: number) {
    return this.feedbacks.find((f) => f.requestId === requestId);
  }
  createFeedback(input: Omit<FeedbackRecord, 'id' | 'createdAt'>): FeedbackRecord {
    const record = { ...input, id: 1, createdAt: new Date().toISOString() };
    this.feedbacks.push(record);
    return record;
  }

  resetAndSeed(): void {
    this.requests = [];
    this.feedbacks = [];
  }
}

describe('Fake Storage Provider Replacement (Scenario 36)', () => {
  it('replaces FIXFLOW_STORE via NestJS DI without changing business service code', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        CategoriesService,
        RequestsService,
        {
          provide: FIXFLOW_STORE,
          useClass: FakeFixFlowStore,
        },
      ],
    }).compile();

    const categoriesService = moduleRef.get(CategoriesService);
    const requestsService = moduleRef.get(RequestsService);

    const activeCategories = categoriesService.listActive();
    expect(activeCategories).toHaveLength(1);
    expect(activeCategories[0].name).toBe('Fake Lab Equipment');

    const created = requestsService.create(99, {
      title: 'Oscilloscope calibration needed',
      description: 'Lab oscilloscope channel 2 drifts during waveform capture.',
      categoryId: 10,
      building: 'Physics Wing',
      room: 'P-104',
      priority: Priority.MEDIUM,
    });

    expect(created.id).toBe(100);
    expect(created.status).toBe(RequestStatus.OPEN);
    expect(created.requesterId).toBe(99);
  });
});
