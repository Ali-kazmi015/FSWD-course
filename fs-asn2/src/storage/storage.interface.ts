import { Priority } from '../common/enums/priority.enum';
import { RequestStatus } from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';

export interface UserRecord {
  id: number;
  fullName: string;
  email: string;
  passwordHash: string;
  role: Role;
  supportedCategoryIds: number[];
  createdAt: string;
}

export interface CategoryRecord {
  id: number;
  name: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StatusHistoryEntry {
  oldStatus: RequestStatus | null;
  newStatus: RequestStatus;
  actorId: number;
  timestamp: string;
  note?: string;
}

export interface ServiceRequestRecord {
  id: number;
  title: string;
  description: string;
  categoryId: number;
  building: string;
  room: string;
  priority: Priority;
  requesterId: number;
  status: RequestStatus;
  assignedTechnicianId: number | null;
  resolvedByTechnicianId: number | null;
  createdAt: string;
  updatedAt: string;
  statusHistory: StatusHistoryEntry[];
}

export interface FeedbackRecord {
  id: number;
  requestId: number;
  requesterId: number;
  technicianId: number;
  rating: number;
  comment?: string;
  createdAt: string;
}

// Typed contract for FixFlow storage. Any storage provider (in-memory, fake, etc.) implements this interface.
export interface FixFlowStore {
  getUsers(): UserRecord[];
  findUserById(id: number): UserRecord | undefined;
  findUserByEmail(email: string): UserRecord | undefined;
  createUser(input: Omit<UserRecord, 'id' | 'createdAt'>): UserRecord;

  getCategories(): CategoryRecord[];
  findCategoryById(id: number): CategoryRecord | undefined;
  findCategoryByName(name: string): CategoryRecord | undefined;
  createCategory(input: Omit<CategoryRecord, 'id' | 'createdAt' | 'updatedAt'>): CategoryRecord;
  updateCategory(id: number, updates: Partial<CategoryRecord>): CategoryRecord | undefined;

  getRequests(): ServiceRequestRecord[];
  findRequestById(id: number): ServiceRequestRecord | undefined;
  createRequest(
    input: Omit<ServiceRequestRecord, 'id' | 'createdAt' | 'updatedAt'>,
  ): ServiceRequestRecord;
  updateRequest(
    id: number,
    updates: Partial<ServiceRequestRecord>,
  ): ServiceRequestRecord | undefined;

  getFeedbacks(): FeedbackRecord[];
  findFeedbackByRequestId(requestId: number): FeedbackRecord | undefined;
  createFeedback(input: Omit<FeedbackRecord, 'id' | 'createdAt'>): FeedbackRecord;

  resetAndSeed(): void;
}
