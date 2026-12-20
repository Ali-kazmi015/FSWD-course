import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { CategoryEntity } from '../categories/entities/category.entity';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { RequestStatus, UserRole } from '../common/enums';
import { UserEntity } from '../users/entities/user.entity';
import { AssignRequestDto } from './dto/assign-request.dto';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { ListRequestsQueryDto } from './dto/list-requests-query.dto';
import { ReopenRequestDto } from './dto/reopen-request.dto';
import { ResolveRequestDto } from './dto/resolve-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';
import { FeedbackEntity } from './entities/feedback.entity';
import { ServiceRequestEntity } from './entities/service-request.entity';
import { StatusHistoryEntity } from './entities/status-history.entity';

const MAX_ACTIVE_REQUESTS_PER_REQUESTER = 5;
const MAX_ACTIVE_JOBS_PER_TECHNICIAN = 3;

const REQUESTER_ACTIVE_STATUSES = [
  RequestStatus.OPEN,
  RequestStatus.ASSIGNED,
  RequestStatus.IN_PROGRESS,
];

const TECHNICIAN_ACTIVE_STATUSES = [
  RequestStatus.ASSIGNED,
  RequestStatus.IN_PROGRESS,
];

@Injectable()
export class RequestsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(ServiceRequestEntity)
    private readonly requestRepo: Repository<ServiceRequestEntity>,
    @InjectRepository(StatusHistoryEntity)
    private readonly historyRepo: Repository<StatusHistoryEntity>,
    @InjectRepository(FeedbackEntity)
    private readonly feedbackRepo: Repository<FeedbackEntity>,
    @InjectRepository(CategoryEntity)
    private readonly categoryRepo: Repository<CategoryEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
  ) {}

  private formatHistoryItem(entry: StatusHistoryEntity) {
    return {
      oldStatus: entry.oldStatus,
      newStatus: entry.newStatus,
      actorId: entry.actorId,
      timestamp: entry.timestamp.toISOString(),
      ...(entry.note !== null && entry.note !== undefined ? { note: entry.note } : {}),
    };
  }

  private formatRequest(
    request: ServiceRequestEntity,
    history: StatusHistoryEntity[],
  ) {
    return {
      id: request.id,
      title: request.title,
      description: request.description,
      categoryId: request.categoryId,
      building: request.building,
      room: request.room,
      priority: request.priority,
      requesterId: request.requesterId,
      status: request.status,
      assignedTechnicianId: request.assignedTechnicianId,
      resolvedByTechnicianId: request.resolvedByTechnicianId,
      createdAt: request.createdAt.toISOString(),
      updatedAt: request.updatedAt.toISOString(),
      statusHistory: history.map((entry) => this.formatHistoryItem(entry)),
    };
  }

  private formatFeedback(feedback: FeedbackEntity) {
    return {
      id: feedback.id,
      requestId: feedback.requestId,
      requesterId: feedback.requesterId,
      technicianId: feedback.technicianId,
      rating: feedback.rating,
      ...(feedback.comment !== null && feedback.comment !== undefined
        ? { comment: feedback.comment }
        : {}),
      createdAt: feedback.createdAt.toISOString(),
    };
  }

  private async getChronologicalHistory(
    manager: EntityManager,
    requestId: number,
  ): Promise<StatusHistoryEntity[]> {
    return manager.getRepository(StatusHistoryEntity).find({
      where: { requestId },
      order: { timestamp: 'ASC', id: 'ASC' },
    });
  }

  private async countRequesterActiveRequests(
    manager: EntityManager,
    requesterId: number,
  ): Promise<number> {
    return manager.getRepository(ServiceRequestEntity).count({
      where: {
        requesterId,
        status: In(REQUESTER_ACTIVE_STATUSES),
      },
    });
  }

  private async countTechnicianActiveJobs(
    manager: EntityManager,
    technicianId: number,
  ): Promise<number> {
    return manager.getRepository(ServiceRequestEntity).count({
      where: {
        assignedTechnicianId: technicianId,
        status: In(TECHNICIAN_ACTIVE_STATUSES),
      },
    });
  }

  // Locks the requester row inside a DB transaction so concurrent creates
  // cannot bypass the 5-active-request limit.
  async create(requesterId: number, dto: CreateRequestDto) {
    return this.dataSource.transaction(async (manager) => {
      await manager.getRepository(UserEntity).findOne({
        where: { id: requesterId },
        lock: { mode: 'pessimistic_write' },
      });

      const category = await manager
        .getRepository(CategoryEntity)
        .findOneBy({ id: dto.categoryId });

      if (!category) {
        throw new NotFoundException(`Category #${dto.categoryId} not found`);
      }
      if (!category.isActive) {
        throw new ConflictException('Cannot create a request for a deactivated category');
      }

      const activeCount = await this.countRequesterActiveRequests(manager, requesterId);
      if (activeCount >= MAX_ACTIVE_REQUESTS_PER_REQUESTER) {
        throw new ConflictException(
          `Requester cannot have more than ${MAX_ACTIVE_REQUESTS_PER_REQUESTER} active requests`,
        );
      }

      const requestRepo = manager.getRepository(ServiceRequestEntity);
      const historyRepo = manager.getRepository(StatusHistoryEntity);

      const createdRequest = requestRepo.create({
        title: dto.title,
        description: dto.description,
        categoryId: dto.categoryId,
        building: dto.building,
        room: dto.room,
        priority: dto.priority,
        requesterId,
        status: RequestStatus.OPEN,
        assignedTechnicianId: null,
        resolvedByTechnicianId: null,
      });
      const savedRequest = await requestRepo.save(createdRequest);

      const initialHistory = historyRepo.create({
        requestId: savedRequest.id,
        oldStatus: null,
        newStatus: RequestStatus.OPEN,
        actorId: requesterId,
        note: 'Request created',
      });
      const savedHistory = await historyRepo.save(initialHistory);

      return this.formatRequest(savedRequest, [savedHistory]);
    });
  }

  async list(user: AuthenticatedUser, query: ListRequestsQueryDto) {
    const qb = this.requestRepo.createQueryBuilder('req');

    // Step 1: Apply role-based visibility BEFORE filtering, counting, and pagination.
    if (user.role === UserRole.REQUESTER) {
      qb.andWhere('req.requesterId = :userId', { userId: user.id });
    } else if (user.role === UserRole.TECHNICIAN) {
      qb.andWhere('req.assignedTechnicianId = :userId', { userId: user.id });
    }

    // Step 2: Apply combined filters.
    if (query.search && query.search.length > 0) {
      qb.andWhere('req.title ILIKE :search', { search: `%${query.search}%` });
    }
    if (query.categoryId !== undefined) {
      qb.andWhere('req.categoryId = :categoryId', { categoryId: query.categoryId });
    }
    if (query.status !== undefined) {
      qb.andWhere('req.status = :status', { status: query.status });
    }
    if (query.priority !== undefined) {
      qb.andWhere('req.priority = :priority', { priority: query.priority });
    }

    // Step 3: Sort newest first, with ID descending as tie-breaker.
    qb.orderBy('req.createdAt', 'DESC').addOrderBy('req.id', 'DESC');

    // Step 4: Paginate (default page=1, limit=10).
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    qb.skip((page - 1) * limit).take(limit);

    const [rows, totalItems] = await qb.getManyAndCount();
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

    let historyByRequestId = new Map<number, StatusHistoryEntity[]>();
    if (rows.length > 0) {
      const requestIds = rows.map((r) => r.id);
      const histories = await this.historyRepo.find({
        where: { requestId: In(requestIds) },
        order: { timestamp: 'ASC', id: 'ASC' },
      });

      historyByRequestId = new Map<number, StatusHistoryEntity[]>();
      for (const h of histories) {
        const list = historyByRequestId.get(h.requestId) ?? [];
        list.push(h);
        historyByRequestId.set(h.requestId, list);
      }
    }

    const items = rows.map((row) =>
      this.formatRequest(row, historyByRequestId.get(row.id) ?? []),
    );

    return {
      items,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
      },
    };
  }

  async getDetails(id: number, user: AuthenticatedUser) {
    const request = await this.requestRepo.findOneBy({ id });
    if (!request) {
      throw new NotFoundException(`Request #${id} not found`);
    }

    if (user.role === UserRole.REQUESTER && request.requesterId !== user.id) {
      throw new ForbiddenException('You can only view your own requests');
    }
    if (user.role === UserRole.TECHNICIAN && request.assignedTechnicianId !== user.id) {
      throw new ForbiddenException('You can only view requests assigned to you');
    }

    const [category, history, feedbackEntity, tech] = await Promise.all([
      this.categoryRepo.findOneBy({ id: request.categoryId }),
      this.getChronologicalHistory(this.dataSource.manager, request.id),
      this.feedbackRepo.findOneBy({ requestId: request.id }),
      request.assignedTechnicianId
        ? this.userRepo.findOneBy({ id: request.assignedTechnicianId })
        : Promise.resolve(null),
    ]);

    const assignedTechnician = tech
      ? { id: tech.id, fullName: tech.fullName, email: tech.email }
      : null;

    return {
      ...this.formatRequest(request, history),
      category: category ?? null,
      assignedTechnician,
      feedback: feedbackEntity ? this.formatFeedback(feedbackEntity) : null,
    };
  }

  async updateOwnOpen(id: number, requesterId: number, dto: UpdateRequestDto) {
    const hasChanges =
      dto.title !== undefined ||
      dto.description !== undefined ||
      dto.categoryId !== undefined ||
      dto.building !== undefined ||
      dto.room !== undefined ||
      dto.priority !== undefined;

    if (!hasChanges) {
      throw new BadRequestException('Update body cannot be empty');
    }

    return this.dataSource.transaction(async (manager) => {
      const requestRepo = manager.getRepository(ServiceRequestEntity);
      const request = await requestRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!request) {
        throw new NotFoundException(`Request #${id} not found`);
      }

      // Check ownership BEFORE status so unauthorized users get 403.
      if (request.requesterId !== requesterId) {
        throw new ForbiddenException('You can only edit your own requests');
      }

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException('Only OPEN requests can be edited');
      }

      if (dto.categoryId !== undefined) {
        const category = await manager
          .getRepository(CategoryEntity)
          .findOneBy({ id: dto.categoryId });

        if (!category) {
          throw new NotFoundException(`Category #${dto.categoryId} not found`);
        }
        if (!category.isActive) {
          throw new ConflictException('Cannot switch request to a deactivated category');
        }
        request.categoryId = dto.categoryId;
      }

      if (dto.title !== undefined) request.title = dto.title;
      if (dto.description !== undefined) request.description = dto.description;
      if (dto.building !== undefined) request.building = dto.building;
      if (dto.room !== undefined) request.room = dto.room;
      if (dto.priority !== undefined) request.priority = dto.priority;

      const saved = await requestRepo.save(request);
      const history = await this.getChronologicalHistory(manager, saved.id);
      return this.formatRequest(saved, history);
    });
  }

  async cancelOwnOpen(id: number, requesterId: number) {
    return this.dataSource.transaction(async (manager) => {
      const requestRepo = manager.getRepository(ServiceRequestEntity);
      const historyRepo = manager.getRepository(StatusHistoryEntity);

      const request = await requestRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!request) {
        throw new NotFoundException(`Request #${id} not found`);
      }

      if (request.requesterId !== requesterId) {
        throw new ForbiddenException('You can only cancel your own requests');
      }

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException('Only OPEN requests can be cancelled');
      }

      const oldStatus = request.status;
      request.status = RequestStatus.CANCELLED;
      const saved = await requestRepo.save(request);

      await historyRepo.save(
        historyRepo.create({
          requestId: saved.id,
          oldStatus,
          newStatus: RequestStatus.CANCELLED,
          actorId: requesterId,
          note: 'Cancelled by requester',
        }),
      );

      const history = await this.getChronologicalHistory(manager, saved.id);
      return this.formatRequest(saved, history);
    });
  }

  // Transaction + pessimistic write locks (always user row then request row)
  // prevent concurrent assignments from bypassing the 3-job technician cap.
  async assign(id: number, dispatcherId: number, dto: AssignRequestDto) {
    return this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(UserEntity);
      const requestRepo = manager.getRepository(ServiceRequestEntity);
      const historyRepo = manager.getRepository(StatusHistoryEntity);

      // Lock technician row first (consistent lock order: users -> service_requests).
      const technician = await userRepo.findOne({
        where: { id: dto.technicianId },
        lock: { mode: 'pessimistic_write' },
      });

      const request = await requestRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!request) {
        throw new NotFoundException(`Request #${id} not found`);
      }

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException('Only OPEN requests can be assigned');
      }

      if (!technician || technician.role !== UserRole.TECHNICIAN) {
        throw new NotFoundException(`Technician #${dto.technicianId} not found`);
      }

      const techWithCategories = await userRepo.findOne({
        where: { id: technician.id },
        relations: { supportedCategories: true },
      });

      const supportedCategoryIds = (techWithCategories?.supportedCategories ?? []).map(
        (cat) => cat.id,
      );
      if (!supportedCategoryIds.includes(request.categoryId)) {
        throw new ConflictException('Technician does not support this request category');
      }

      const activeJobs = await this.countTechnicianActiveJobs(manager, technician.id);
      if (activeJobs >= MAX_ACTIVE_JOBS_PER_TECHNICIAN) {
        throw new ConflictException(
          `Technician already has the maximum of ${MAX_ACTIVE_JOBS_PER_TECHNICIAN} active jobs`,
        );
      }

      const oldStatus = request.status;
      request.assignedTechnicianId = technician.id;
      request.status = RequestStatus.ASSIGNED;
      const saved = await requestRepo.save(request);

      await historyRepo.save(
        historyRepo.create({
          requestId: saved.id,
          oldStatus,
          newStatus: RequestStatus.ASSIGNED,
          actorId: dispatcherId,
          note: `Assigned to technician #${technician.id}`,
        }),
      );

      const history = await this.getChronologicalHistory(manager, saved.id);
      return this.formatRequest(saved, history);
    });
  }

  async start(id: number, technicianId: number) {
    return this.dataSource.transaction(async (manager) => {
      const requestRepo = manager.getRepository(ServiceRequestEntity);
      const historyRepo = manager.getRepository(StatusHistoryEntity);

      const request = await requestRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!request) {
        throw new NotFoundException(`Request #${id} not found`);
      }

      if (request.assignedTechnicianId !== technicianId) {
        throw new ForbiddenException('Only the assigned technician can start this request');
      }

      if (request.status !== RequestStatus.ASSIGNED) {
        throw new ConflictException('Only ASSIGNED requests can be started');
      }

      const oldStatus = request.status;
      request.status = RequestStatus.IN_PROGRESS;
      const saved = await requestRepo.save(request);

      await historyRepo.save(
        historyRepo.create({
          requestId: saved.id,
          oldStatus,
          newStatus: RequestStatus.IN_PROGRESS,
          actorId: technicianId,
          note: 'Technician started work',
        }),
      );

      const history = await this.getChronologicalHistory(manager, saved.id);
      return this.formatRequest(saved, history);
    });
  }

  async resolve(id: number, technicianId: number, dto: ResolveRequestDto) {
    return this.dataSource.transaction(async (manager) => {
      const requestRepo = manager.getRepository(ServiceRequestEntity);
      const historyRepo = manager.getRepository(StatusHistoryEntity);

      const request = await requestRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!request) {
        throw new NotFoundException(`Request #${id} not found`);
      }

      if (request.assignedTechnicianId !== technicianId) {
        throw new ForbiddenException('Only the assigned technician can resolve this request');
      }

      if (request.status !== RequestStatus.IN_PROGRESS) {
        throw new ConflictException('Only IN_PROGRESS requests can be resolved');
      }

      const oldStatus = request.status;
      request.status = RequestStatus.RESOLVED;
      request.resolvedByTechnicianId = technicianId;
      const saved = await requestRepo.save(request);

      await historyRepo.save(
        historyRepo.create({
          requestId: saved.id,
          oldStatus,
          newStatus: RequestStatus.RESOLVED,
          actorId: technicianId,
          note: dto.resolutionNote,
        }),
      );

      const history = await this.getChronologicalHistory(manager, saved.id);
      return this.formatRequest(saved, history);
    });
  }

  async close(id: number, requesterId: number) {
    return this.dataSource.transaction(async (manager) => {
      const requestRepo = manager.getRepository(ServiceRequestEntity);
      const historyRepo = manager.getRepository(StatusHistoryEntity);

      const request = await requestRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!request) {
        throw new NotFoundException(`Request #${id} not found`);
      }

      if (request.requesterId !== requesterId) {
        throw new ForbiddenException('Only the original requester can close this request');
      }

      if (request.status !== RequestStatus.RESOLVED) {
        throw new ConflictException('Only RESOLVED requests can be closed');
      }

      const oldStatus = request.status;
      request.status = RequestStatus.CLOSED;
      const saved = await requestRepo.save(request);

      await historyRepo.save(
        historyRepo.create({
          requestId: saved.id,
          oldStatus,
          newStatus: RequestStatus.CLOSED,
          actorId: requesterId,
          note: 'Requester confirmed completion',
        }),
      );

      const history = await this.getChronologicalHistory(manager, saved.id);
      return this.formatRequest(saved, history);
    });
  }

  // Only CLOSED requests can be reopened; clears assignment, preserves previous
  // history, and enforces the 5-active-request cap inside a transaction.
  async reopen(id: number, requesterId: number, dto: ReopenRequestDto) {
    return this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(UserEntity);
      const requestRepo = manager.getRepository(ServiceRequestEntity);
      const historyRepo = manager.getRepository(StatusHistoryEntity);

      await userRepo.findOne({
        where: { id: requesterId },
        lock: { mode: 'pessimistic_write' },
      });

      const request = await requestRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!request) {
        throw new NotFoundException(`Request #${id} not found`);
      }

      if (request.requesterId !== requesterId) {
        throw new ForbiddenException('Only the original requester can reopen this request');
      }

      if (request.status !== RequestStatus.CLOSED) {
        throw new ConflictException('Only CLOSED requests can be reopened');
      }

      const activeCount = await this.countRequesterActiveRequests(manager, requesterId);
      if (activeCount >= MAX_ACTIVE_REQUESTS_PER_REQUESTER) {
        throw new ConflictException(
          `Requester cannot have more than ${MAX_ACTIVE_REQUESTS_PER_REQUESTER} active requests`,
        );
      }

      const oldStatus = request.status;
      request.assignedTechnicianId = null;
      request.status = RequestStatus.OPEN;
      const saved = await requestRepo.save(request);

      await historyRepo.save(
        historyRepo.create({
          requestId: saved.id,
          oldStatus,
          newStatus: RequestStatus.OPEN,
          actorId: requesterId,
          note: dto.reason,
        }),
      );

      const history = await this.getChronologicalHistory(manager, saved.id);
      return this.formatRequest(saved, history);
    });
  }

  // Only the request owner can submit one feedback after the request is CLOSED.
  // Feedback is always attributed to the technician who most recently resolved the request.
  async submitFeedback(id: number, requesterId: number, dto: CreateFeedbackDto) {
    return this.dataSource.transaction(async (manager) => {
      const requestRepo = manager.getRepository(ServiceRequestEntity);
      const feedbackRepo = manager.getRepository(FeedbackEntity);

      const request = await requestRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!request) {
        throw new NotFoundException(`Request #${id} not found`);
      }

      if (request.requesterId !== requesterId) {
        throw new ForbiddenException('Only the original requester can submit feedback');
      }

      if (request.status !== RequestStatus.CLOSED) {
        throw new ConflictException('Feedback can only be submitted for CLOSED requests');
      }

      const existing = await feedbackRepo.findOneBy({ requestId: id });
      if (existing) {
        throw new ConflictException('Feedback has already been submitted for this request');
      }

      const technicianId = request.resolvedByTechnicianId ?? request.assignedTechnicianId;
      if (!technicianId) {
        throw new ConflictException('No technician recorded for this repair');
      }

      const feedback = feedbackRepo.create({
        requestId: id,
        requesterId,
        technicianId,
        rating: dto.rating,
        comment: dto.comment ?? null,
      });

      const saved = await feedbackRepo.save(feedback);
      return this.formatFeedback(saved);
    });
  }
}
