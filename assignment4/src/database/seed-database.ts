import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { CategoryEntity } from '../categories/entities/category.entity';
import { Priority, RequestStatus, UserRole } from '../common/enums';
import { FeedbackEntity } from '../requests/entities/feedback.entity';
import { ServiceRequestEntity } from '../requests/entities/service-request.entity';
import { StatusHistoryEntity } from '../requests/entities/status-history.entity';
import { UserEntity } from '../users/entities/user.entity';

export interface SeedSummary {
  usersCount: number;
  categoriesCount: number;
  requestsCount: number;
  feedbacksCount: number;
  categories: Array<{ id: number; name: string; isActive: boolean }>;
  users: Array<{
    id: number;
    role: UserRole;
    fullName: string;
    email: string;
    supportedCategoryIds: number[];
  }>;
}

const SEED_CATEGORIES = [
  {
    id: 1,
    name: 'Electrical',
    description: 'Lights, fans, sockets, switches, and classroom power issues.',
    isActive: true,
    createdAt: new Date('2026-10-01T08:00:00.000Z'),
    updatedAt: new Date('2026-10-01T08:00:00.000Z'),
  },
  {
    id: 2,
    name: 'Plumbing',
    description: 'Leaking pipes, washroom taps, sinks, and drainage repairs.',
    isActive: true,
    createdAt: new Date('2026-10-01T08:00:00.000Z'),
    updatedAt: new Date('2026-10-01T08:00:00.000Z'),
  },
  {
    id: 3,
    name: 'IT Support',
    description: 'Lab computers, projectors, HDMI cables, and campus Wi-Fi.',
    isActive: true,
    createdAt: new Date('2026-10-01T08:00:00.000Z'),
    updatedAt: new Date('2026-10-01T08:00:00.000Z'),
  },
  {
    id: 4,
    name: 'Furniture',
    description: 'Chairs, desks, doors, locks, and classroom whiteboards.',
    isActive: true,
    createdAt: new Date('2026-10-01T08:00:00.000Z'),
    updatedAt: new Date('2026-10-01T08:00:00.000Z'),
  },
];

const SEED_USERS = [
  {
    id: 1,
    fullName: 'Alice Johnson',
    email: 'alice@campus.edu',
    role: UserRole.REQUESTER,
    supportedCategoryNames: [] as string[],
    createdAt: new Date('2026-10-01T08:05:00.000Z'),
  },
  {
    id: 2,
    fullName: 'Bob Smith',
    email: 'bob@campus.edu',
    role: UserRole.REQUESTER,
    supportedCategoryNames: [] as string[],
    createdAt: new Date('2026-10-01T08:06:00.000Z'),
  },
  {
    id: 3,
    fullName: 'Usman Tariq',
    email: 'tech.electric@campus.edu',
    role: UserRole.TECHNICIAN,
    supportedCategoryNames: ['Electrical', 'Furniture'],
    createdAt: new Date('2026-10-01T08:07:00.000Z'),
  },
  {
    id: 4,
    fullName: 'Bilal Ahmed',
    email: 'tech.plumbing@campus.edu',
    role: UserRole.TECHNICIAN,
    supportedCategoryNames: ['Plumbing'],
    createdAt: new Date('2026-10-01T08:08:00.000Z'),
  },
  {
    id: 5,
    fullName: 'Sana Malik',
    email: 'tech.it@campus.edu',
    role: UserRole.TECHNICIAN,
    supportedCategoryNames: ['IT Support', 'Electrical'],
    createdAt: new Date('2026-10-01T08:09:00.000Z'),
  },
  {
    id: 6,
    fullName: 'Dr. Nadia Khan',
    email: 'dispatcher@campus.edu',
    role: UserRole.DISPATCHER,
    supportedCategoryNames: [] as string[],
    createdAt: new Date('2026-10-01T08:10:00.000Z'),
  },
];

// Idempotent PostgreSQL seeding: safe to run multiple times without creating duplicates.
export async function seedDatabase(dataSource: DataSource): Promise<SeedSummary> {
  const demoPasswordHash = bcrypt.hashSync('Campus123', 8);

  await dataSource.transaction(async (manager) => {
    const categoryRepo = manager.getRepository(CategoryEntity);
    const userRepo = manager.getRepository(UserEntity);
    const requestRepo = manager.getRepository(ServiceRequestEntity);
    const historyRepo = manager.getRepository(StatusHistoryEntity);
    const feedbackRepo = manager.getRepository(FeedbackEntity);

    // 1. Seed Categories
    const categoryByName = new Map<string, CategoryEntity>();
    for (const seedCat of SEED_CATEGORIES) {
      let existing = await categoryRepo
        .createQueryBuilder('c')
        .where('LOWER(c.name) = LOWER(:name)', { name: seedCat.name })
        .getOne();

      if (!existing) {
        const idTaken = await categoryRepo.findOneBy({ id: seedCat.id });
        const payload = idTaken
          ? {
              name: seedCat.name,
              description: seedCat.description,
              isActive: seedCat.isActive,
              createdAt: seedCat.createdAt,
              updatedAt: seedCat.updatedAt,
            }
          : seedCat;
        existing = await categoryRepo.save(categoryRepo.create(payload));
      }
      categoryByName.set(seedCat.name, existing);
    }

    // 2. Seed Users + supported categories join rows
    const userByEmail = new Map<string, UserEntity>();
    for (const seedUser of SEED_USERS) {
      let existing = await userRepo
        .createQueryBuilder('u')
        .where('LOWER(u.email) = LOWER(:email)', { email: seedUser.email })
        .getOne();

      if (!existing) {
        const idTaken = await userRepo.findOneBy({ id: seedUser.id });
        const payload = idTaken
          ? {
              fullName: seedUser.fullName,
              email: seedUser.email,
              passwordHash: demoPasswordHash,
              role: seedUser.role,
              createdAt: seedUser.createdAt,
            }
          : {
              id: seedUser.id,
              fullName: seedUser.fullName,
              email: seedUser.email,
              passwordHash: demoPasswordHash,
              role: seedUser.role,
              createdAt: seedUser.createdAt,
            };
        existing = await userRepo.save(userRepo.create(payload));
      }

      for (const catName of seedUser.supportedCategoryNames) {
        const cat = categoryByName.get(catName);
        if (cat) {
          await manager.query(
            `INSERT INTO "user_supported_categories" ("user_id", "category_id")
             VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [existing.id, cat.id],
          );
        }
      }

      userByEmail.set(seedUser.email, existing);
    }

    const alice = userByEmail.get('alice@campus.edu')!;
    const bob = userByEmail.get('bob@campus.edu')!;
    const usman = userByEmail.get('tech.electric@campus.edu')!;
    const bilal = userByEmail.get('tech.plumbing@campus.edu')!;
    const sana = userByEmail.get('tech.it@campus.edu')!;
    const dispatcher = userByEmail.get('dispatcher@campus.edu')!;

    const electrical = categoryByName.get('Electrical')!;
    const plumbing = categoryByName.get('Plumbing')!;
    const itSupport = categoryByName.get('IT Support')!;
    const furniture = categoryByName.get('Furniture')!;

    // 3. Seed Representative Requests + Status Histories
    const seedRequests = [
      {
        id: 1,
        title: 'Flickering ceiling light in Lab 101',
        description:
          'The main fluorescent light near the whiteboard keeps flickering during class.',
        categoryId: electrical.id,
        building: 'CS Block',
        room: '101',
        priority: Priority.HIGH,
        requesterId: alice.id,
        status: RequestStatus.OPEN,
        assignedTechnicianId: null,
        resolvedByTechnicianId: null,
        createdAt: new Date('2026-10-02T09:00:00.000Z'),
        updatedAt: new Date('2026-10-02T09:00:00.000Z'),
        history: [
          {
            oldStatus: null,
            newStatus: RequestStatus.OPEN,
            actorId: alice.id,
            timestamp: new Date('2026-10-02T09:00:00.000Z'),
            note: 'Request created',
          },
        ],
      },
      {
        id: 2,
        title: 'Leaking sink pipe on second floor',
        description:
          'Water is dripping under the left washroom sink and wetting the floor.',
        categoryId: plumbing.id,
        building: 'Science Hall',
        room: '204',
        priority: Priority.MEDIUM,
        requesterId: alice.id,
        status: RequestStatus.ASSIGNED,
        assignedTechnicianId: bilal.id,
        resolvedByTechnicianId: null,
        createdAt: new Date('2026-10-02T10:00:00.000Z'),
        updatedAt: new Date('2026-10-02T10:30:00.000Z'),
        history: [
          {
            oldStatus: null,
            newStatus: RequestStatus.OPEN,
            actorId: alice.id,
            timestamp: new Date('2026-10-02T10:00:00.000Z'),
            note: 'Request created',
          },
          {
            oldStatus: RequestStatus.OPEN,
            newStatus: RequestStatus.ASSIGNED,
            actorId: dispatcher.id,
            timestamp: new Date('2026-10-02T10:30:00.000Z'),
            note: `Assigned to technician #${bilal.id}`,
          },
        ],
      },
      {
        id: 3,
        title: 'Projector shows no HDMI signal',
        description:
          'The lecture hall projector powers on but does not detect any laptop signal.',
        categoryId: itSupport.id,
        building: 'Engineering Wing',
        room: '305',
        priority: Priority.HIGH,
        requesterId: bob.id,
        status: RequestStatus.IN_PROGRESS,
        assignedTechnicianId: sana.id,
        resolvedByTechnicianId: null,
        createdAt: new Date('2026-10-03T09:00:00.000Z'),
        updatedAt: new Date('2026-10-03T11:00:00.000Z'),
        history: [
          {
            oldStatus: null,
            newStatus: RequestStatus.OPEN,
            actorId: bob.id,
            timestamp: new Date('2026-10-03T09:00:00.000Z'),
            note: 'Request created',
          },
          {
            oldStatus: RequestStatus.OPEN,
            newStatus: RequestStatus.ASSIGNED,
            actorId: dispatcher.id,
            timestamp: new Date('2026-10-03T09:45:00.000Z'),
            note: `Assigned to technician #${sana.id}`,
          },
          {
            oldStatus: RequestStatus.ASSIGNED,
            newStatus: RequestStatus.IN_PROGRESS,
            actorId: sana.id,
            timestamp: new Date('2026-10-03T11:00:00.000Z'),
            note: 'Technician started work',
          },
        ],
      },
      {
        id: 4,
        title: 'Broken desk chair near back row',
        description:
          'One student chair has a loose backrest bolt and wobbles when seated.',
        categoryId: furniture.id,
        building: 'Library',
        room: 'G-12',
        priority: Priority.LOW,
        requesterId: bob.id,
        status: RequestStatus.CLOSED,
        assignedTechnicianId: usman.id,
        resolvedByTechnicianId: usman.id,
        createdAt: new Date('2026-10-01T11:00:00.000Z'),
        updatedAt: new Date('2026-10-01T15:00:00.000Z'),
        history: [
          {
            oldStatus: null,
            newStatus: RequestStatus.OPEN,
            actorId: bob.id,
            timestamp: new Date('2026-10-01T11:00:00.000Z'),
            note: 'Request created',
          },
          {
            oldStatus: RequestStatus.OPEN,
            newStatus: RequestStatus.ASSIGNED,
            actorId: dispatcher.id,
            timestamp: new Date('2026-10-01T11:30:00.000Z'),
            note: `Assigned to technician #${usman.id}`,
          },
          {
            oldStatus: RequestStatus.ASSIGNED,
            newStatus: RequestStatus.IN_PROGRESS,
            actorId: usman.id,
            timestamp: new Date('2026-10-01T12:00:00.000Z'),
            note: 'Technician started work',
          },
          {
            oldStatus: RequestStatus.IN_PROGRESS,
            newStatus: RequestStatus.RESOLVED,
            actorId: usman.id,
            timestamp: new Date('2026-10-01T14:00:00.000Z'),
            note: 'Tightened and replaced the damaged chair bolts.',
          },
          {
            oldStatus: RequestStatus.RESOLVED,
            newStatus: RequestStatus.CLOSED,
            actorId: bob.id,
            timestamp: new Date('2026-10-01T15:00:00.000Z'),
            note: 'Requester confirmed completion',
          },
        ],
      },
    ];

    let chairRequest: ServiceRequestEntity | null = null;
    for (const seedReq of seedRequests) {
      let existingReq = await requestRepo.findOneBy({
        title: seedReq.title,
        requesterId: seedReq.requesterId,
      });

      if (!existingReq) {
        const idTaken = await requestRepo.findOneBy({ id: seedReq.id });
        const { history, id, ...baseFields } = seedReq;
        const savedReq = await requestRepo.save(
          requestRepo.create(idTaken ? baseFields : { id, ...baseFields }),
        );

        for (const h of history) {
          await historyRepo.save(
            historyRepo.create({
              requestId: savedReq.id,
              oldStatus: h.oldStatus,
              newStatus: h.newStatus,
              actorId: h.actorId,
              timestamp: h.timestamp,
              note: h.note,
            }),
          );
        }
        existingReq = savedReq;
      }

      if (seedReq.id === 4) {
        chairRequest = existingReq;
      }
    }

    // 4. Seed Feedback on closed chair request
    if (chairRequest) {
      const existingFeedback = await feedbackRepo.findOneBy({
        requestId: chairRequest.id,
      });

      if (!existingFeedback) {
        const idTaken = await feedbackRepo.findOneBy({ id: 1 });
        await feedbackRepo.save(
          feedbackRepo.create({
            ...(idTaken ? {} : { id: 1 }),
            requestId: chairRequest.id,
            requesterId: bob.id,
            technicianId: usman.id,
            rating: 5,
            comment: 'Chair was fixed quickly and feels sturdy now.',
            createdAt: new Date('2026-10-01T15:10:00.000Z'),
          }),
        );
      }
    }

    // 5. Sync PostgreSQL SERIAL sequences after explicit-ID inserts
    for (const table of [
      'categories',
      'users',
      'service_requests',
      'status_histories',
      'feedbacks',
    ]) {
      await manager.query(
        `SELECT setval(
           pg_get_serial_sequence($1, 'id'),
           COALESCE((SELECT MAX(id) FROM "${table}"), 1),
           EXISTS (SELECT 1 FROM "${table}")
         )`,
        [table],
      );
    }
  });

  const [categories, users, requestsCount, feedbacksCount] = await Promise.all([
    dataSource.getRepository(CategoryEntity).find({ order: { id: 'ASC' } }),
    dataSource.getRepository(UserEntity).find({
      relations: { supportedCategories: true },
      order: { id: 'ASC' },
    }),
    dataSource.getRepository(ServiceRequestEntity).count(),
    dataSource.getRepository(FeedbackEntity).count(),
  ]);

  return {
    usersCount: users.length,
    categoriesCount: categories.length,
    requestsCount,
    feedbacksCount,
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      isActive: c.isActive,
    })),
    users: users.map((u) => ({
      id: u.id,
      role: u.role,
      fullName: u.fullName,
      email: u.email,
      supportedCategoryIds: (u.supportedCategories ?? [])
        .map((c) => c.id)
        .sort((a, b) => a - b),
    })),
  };
}

// Used exclusively by automated tests against FixFlowDB_test.
export async function resetAndSeedTestDatabase(
  dataSource: DataSource,
): Promise<SeedSummary> {
  const rows = await dataSource.query('SELECT current_database() AS db');
  const dbName = rows[0]?.db;
  if (dbName !== 'FixFlowDB_test') {
    throw new Error(
      `Refusing to truncate database "${dbName}". Only FixFlowDB_test may be reset.`,
    );
  }

  await dataSource.query(
    'TRUNCATE TABLE "feedbacks", "status_histories", "service_requests", "user_supported_categories", "users", "categories" RESTART IDENTITY CASCADE',
  );

  return seedDatabase(dataSource);
}
