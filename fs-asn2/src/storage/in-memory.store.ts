import { Injectable } from '@nestjs/common';
import { createSeedData } from './seed-data';
import {
  CategoryRecord,
  FeedbackRecord,
  FixFlowStore,
  ServiceRequestRecord,
  UserRecord,
} from './storage.interface';

// Simple in-memory implementation of FixFlowStore.
// All data lives in JavaScript arrays and resets whenever the server restarts.
@Injectable()
export class InMemoryFixFlowStore implements FixFlowStore {
  private users: UserRecord[] = [];
  private categories: CategoryRecord[] = [];
  private requests: ServiceRequestRecord[] = [];
  private feedbacks: FeedbackRecord[] = [];

  private nextUserId = 1;
  private nextCategoryId = 1;
  private nextRequestId = 1;
  private nextFeedbackId = 1;

  constructor() {
    this.resetAndSeed();
  }

  resetAndSeed(): void {
    const seed = createSeedData();
    this.users = seed.users;
    this.categories = seed.categories;
    this.requests = seed.requests;
    this.feedbacks = seed.feedbacks;

    this.nextUserId = this.users.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    this.nextCategoryId =
      this.categories.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    this.nextRequestId = this.requests.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    this.nextFeedbackId =
      this.feedbacks.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  }

  getUsers(): UserRecord[] {
    return this.users;
  }

  findUserById(id: number): UserRecord | undefined {
    return this.users.find((u) => u.id === id);
  }

  findUserByEmail(email: string): UserRecord | undefined {
    const normalized = email.trim().toLowerCase();
    return this.users.find((u) => u.email.toLowerCase() === normalized);
  }

  createUser(input: Omit<UserRecord, 'id' | 'createdAt'>): UserRecord {
    const user: UserRecord = {
      ...input,
      id: this.nextUserId++,
      createdAt: new Date().toISOString(),
    };
    this.users.push(user);
    return user;
  }

  getCategories(): CategoryRecord[] {
    return this.categories;
  }

  findCategoryById(id: number): CategoryRecord | undefined {
    return this.categories.find((c) => c.id === id);
  }

  findCategoryByName(name: string): CategoryRecord | undefined {
    const normalized = name.trim().toLowerCase();
    return this.categories.find((c) => c.name.toLowerCase() === normalized);
  }

  createCategory(
    input: Omit<CategoryRecord, 'id' | 'createdAt' | 'updatedAt'>,
  ): CategoryRecord {
    const now = new Date().toISOString();
    const category: CategoryRecord = {
      ...input,
      id: this.nextCategoryId++,
      createdAt: now,
      updatedAt: now,
    };
    this.categories.push(category);
    return category;
  }

  updateCategory(id: number, updates: Partial<CategoryRecord>): CategoryRecord | undefined {
    const category = this.findCategoryById(id);
    if (!category) {
      return undefined;
    }

    Object.assign(category, updates, { updatedAt: new Date().toISOString() });
    return category;
  }

  getRequests(): ServiceRequestRecord[] {
    return this.requests;
  }

  findRequestById(id: number): ServiceRequestRecord | undefined {
    return this.requests.find((r) => r.id === id);
  }

  createRequest(
    input: Omit<ServiceRequestRecord, 'id' | 'createdAt' | 'updatedAt'>,
  ): ServiceRequestRecord {
    const now = new Date().toISOString();
    const request: ServiceRequestRecord = {
      ...input,
      id: this.nextRequestId++,
      createdAt: now,
      updatedAt: now,
    };
    this.requests.push(request);
    return request;
  }

  updateRequest(
    id: number,
    updates: Partial<ServiceRequestRecord>,
  ): ServiceRequestRecord | undefined {
    const request = this.findRequestById(id);
    if (!request) {
      return undefined;
    }

    Object.assign(request, updates, { updatedAt: new Date().toISOString() });
    return request;
  }

  getFeedbacks(): FeedbackRecord[] {
    return this.feedbacks;
  }

  findFeedbackByRequestId(requestId: number): FeedbackRecord | undefined {
    return this.feedbacks.find((f) => f.requestId === requestId);
  }

  createFeedback(input: Omit<FeedbackRecord, 'id' | 'createdAt'>): FeedbackRecord {
    const feedback: FeedbackRecord = {
      ...input,
      id: this.nextFeedbackId++,
      createdAt: new Date().toISOString(),
    };
    this.feedbacks.push(feedback);
    return feedback;
  }
}
