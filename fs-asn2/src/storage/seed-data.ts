import * as bcrypt from 'bcryptjs';
import { Priority } from '../common/enums/priority.enum';
import { RequestStatus } from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';
import {
  CategoryRecord,
  FeedbackRecord,
  ServiceRequestRecord,
  UserRecord,
} from './storage.interface';

export interface SeedDataset {
  users: UserRecord[];
  categories: CategoryRecord[];
  requests: ServiceRequestRecord[];
  feedbacks: FeedbackRecord[];
}

// Builds a fresh copy of initial campus maintenance data for seeding and test resets.
export function createSeedData(): SeedDataset {
  // All demo accounts share the easy-to-test password "Campus123".
  const demoPasswordHash = bcrypt.hashSync('Campus123', 8);

  const categories: CategoryRecord[] = [
    {
      id: 1,
      name: 'Electrical',
      description: 'Lighting, power sockets, circuit breakers, and classroom wiring issues.',
      isActive: true,
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    },
    {
      id: 2,
      name: 'Plumbing',
      description: 'Water leaks, blocked sinks, washroom taps, and drainage repairs.',
      isActive: true,
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    },
    {
      id: 3,
      name: 'IT Support',
      description: 'Lab computers, campus Wi-Fi access points, and classroom projectors.',
      isActive: true,
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    },
    {
      id: 4,
      name: 'Furniture',
      description: 'Broken chairs, desks, whiteboards, doors, and lecture hall fixtures.',
      isActive: true,
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-01T08:00:00.000Z',
    },
  ];

  const users: UserRecord[] = [
    {
      id: 1,
      fullName: 'Alice Johnson',
      email: 'alice@campus.edu',
      passwordHash: demoPasswordHash,
      role: Role.REQUESTER,
      supportedCategoryIds: [],
      createdAt: '2026-10-01T08:05:00.000Z',
    },
    {
      id: 2,
      fullName: 'Bob Smith',
      email: 'bob@campus.edu',
      passwordHash: demoPasswordHash,
      role: Role.REQUESTER,
      supportedCategoryIds: [],
      createdAt: '2026-10-01T08:06:00.000Z',
    },
    {
      id: 3,
      fullName: 'Usman Tariq',
      email: 'tech.electric@campus.edu',
      passwordHash: demoPasswordHash,
      role: Role.TECHNICIAN,
      supportedCategoryIds: [1, 4],
      createdAt: '2026-10-01T08:07:00.000Z',
    },
    {
      id: 4,
      fullName: 'Bilal Ahmed',
      email: 'tech.plumbing@campus.edu',
      passwordHash: demoPasswordHash,
      role: Role.TECHNICIAN,
      supportedCategoryIds: [2],
      createdAt: '2026-10-01T08:08:00.000Z',
    },
    {
      id: 5,
      fullName: 'Sana Malik',
      email: 'tech.it@campus.edu',
      passwordHash: demoPasswordHash,
      role: Role.TECHNICIAN,
      supportedCategoryIds: [3, 1],
      createdAt: '2026-10-01T08:09:00.000Z',
    },
    {
      id: 6,
      fullName: 'Dr. Nadia Khan',
      email: 'dispatcher@campus.edu',
      passwordHash: demoPasswordHash,
      role: Role.DISPATCHER,
      supportedCategoryIds: [],
      createdAt: '2026-10-01T08:10:00.000Z',
    },
  ];

  const requests: ServiceRequestRecord[] = [
    {
      id: 1,
      title: 'Flickering ceiling light in Lab 101',
      description: 'The main fluorescent light panel near the whiteboard flickers continuously during lectures.',
      categoryId: 1,
      building: 'CS Block',
      room: '101',
      priority: Priority.HIGH,
      requesterId: 1,
      status: RequestStatus.OPEN,
      assignedTechnicianId: null,
      resolvedByTechnicianId: null,
      createdAt: '2026-10-02T09:00:00.000Z',
      updatedAt: '2026-10-02T09:00:00.000Z',
      statusHistory: [
        {
          oldStatus: null,
          newStatus: RequestStatus.OPEN,
          actorId: 1,
          timestamp: '2026-10-02T09:00:00.000Z',
          note: 'Request created',
        },
      ],
    },
    {
      id: 2,
      title: 'Leaking sink pipe on second floor',
      description: 'Water is dripping from the pipe underneath the left washroom sink and pooling on the tiles.',
      categoryId: 2,
      building: 'Science Hall',
      room: '204',
      priority: Priority.MEDIUM,
      requesterId: 1,
      status: RequestStatus.ASSIGNED,
      assignedTechnicianId: 4,
      resolvedByTechnicianId: null,
      createdAt: '2026-10-02T10:00:00.000Z',
      updatedAt: '2026-10-02T10:30:00.000Z',
      statusHistory: [
        {
          oldStatus: null,
          newStatus: RequestStatus.OPEN,
          actorId: 1,
          timestamp: '2026-10-02T10:00:00.000Z',
          note: 'Request created',
        },
        {
          oldStatus: RequestStatus.OPEN,
          newStatus: RequestStatus.ASSIGNED,
          actorId: 6,
          timestamp: '2026-10-02T10:30:00.000Z',
          note: 'Assigned to technician #4',
        },
      ],
    },
    {
      id: 3,
      title: 'Classroom projector shows no HDMI signal',
      description: 'The ceiling-mounted projector turns on normally but fails to detect any laptop over HDMI.',
      categoryId: 3,
      building: 'Engineering Wing',
      room: '305',
      priority: Priority.HIGH,
      requesterId: 2,
      status: RequestStatus.IN_PROGRESS,
      assignedTechnicianId: 5,
      resolvedByTechnicianId: null,
      createdAt: '2026-10-03T09:00:00.000Z',
      updatedAt: '2026-10-03T11:00:00.000Z',
      statusHistory: [
        {
          oldStatus: null,
          newStatus: RequestStatus.OPEN,
          actorId: 2,
          timestamp: '2026-10-03T09:00:00.000Z',
          note: 'Request created',
        },
        {
          oldStatus: RequestStatus.OPEN,
          newStatus: RequestStatus.ASSIGNED,
          actorId: 6,
          timestamp: '2026-10-03T09:45:00.000Z',
          note: 'Assigned to technician #5',
        },
        {
          oldStatus: RequestStatus.ASSIGNED,
          newStatus: RequestStatus.IN_PROGRESS,
          actorId: 5,
          timestamp: '2026-10-03T11:00:00.000Z',
          note: 'Technician started work',
        },
      ],
    },
    {
      id: 4,
      title: 'Broken desk chair near back row',
      description: 'One student desk chair has a loose backrest bolt and wobbles dangerously when seated.',
      categoryId: 4,
      building: 'Library',
      room: 'G-12',
      priority: Priority.LOW,
      requesterId: 2,
      status: RequestStatus.CLOSED,
      assignedTechnicianId: 3,
      resolvedByTechnicianId: 3,
      createdAt: '2026-10-01T11:00:00.000Z',
      updatedAt: '2026-10-01T15:00:00.000Z',
      statusHistory: [
        {
          oldStatus: null,
          newStatus: RequestStatus.OPEN,
          actorId: 2,
          timestamp: '2026-10-01T11:00:00.000Z',
          note: 'Request created',
        },
        {
          oldStatus: RequestStatus.OPEN,
          newStatus: RequestStatus.ASSIGNED,
          actorId: 6,
          timestamp: '2026-10-01T11:30:00.000Z',
          note: 'Assigned to technician #3',
        },
        {
          oldStatus: RequestStatus.ASSIGNED,
          newStatus: RequestStatus.IN_PROGRESS,
          actorId: 3,
          timestamp: '2026-10-01T12:00:00.000Z',
          note: 'Technician started work',
        },
        {
          oldStatus: RequestStatus.IN_PROGRESS,
          newStatus: RequestStatus.RESOLVED,
          actorId: 3,
          timestamp: '2026-10-01T14:00:00.000Z',
          note: 'Replaced damaged backrest bolts and verified chair stability.',
        },
        {
          oldStatus: RequestStatus.RESOLVED,
          newStatus: RequestStatus.CLOSED,
          actorId: 2,
          timestamp: '2026-10-01T15:00:00.000Z',
          note: 'Requester confirmed completion',
        },
      ],
    },
  ];

  const feedbacks: FeedbackRecord[] = [
    {
      id: 1,
      requestId: 4,
      requesterId: 2,
      technicianId: 3,
      rating: 5,
      comment: 'Chair was repaired quickly and feels completely sturdy now.',
      createdAt: '2026-10-01T15:10:00.000Z',
    },
  ];

  return { users, categories, requests, feedbacks };
}
