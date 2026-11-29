import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { RequestStatus } from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';
import { FIXFLOW_STORE } from '../storage/storage.constants';
import { FixFlowStore, ServiceRequestRecord } from '../storage/storage.interface';
import { AssignRequestDto } from './dto/assign-request.dto';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { ListRequestsQueryDto } from './dto/list-requests-query.dto';
import { ReopenRequestDto } from './dto/reopen-request.dto';
import { ResolveRequestDto } from './dto/resolve-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';

const MAX_ACTIVE_REQUESTS_PER_REQUESTER = 5;
const MAX_ACTIVE_JOBS_PER_TECHNICIAN = 3;

@Injectable()
export class RequestsService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  private countRequesterActiveRequests(requesterId: number): number {
    return this.store
      .getRequests()
      .filter(
        (r) =>
          r.requesterId === requesterId &&
          r.status !== RequestStatus.CLOSED &&
          r.status !== RequestStatus.CANCELLED,
      ).length;
  }

  private countTechnicianActiveJobs(technicianId: number): number {
    return this.store
      .getRequests()
      .filter(
        (r) =>
          r.assignedTechnicianId === technicianId &&
          (r.status === RequestStatus.ASSIGNED || r.status === RequestStatus.IN_PROGRESS),
      ).length;
  }

  // Synchronous check-and-create with no async gaps so simultaneous calls cannot bypass the 5-request cap.
  create(requesterId: number, dto: CreateRequestDto): ServiceRequestRecord {
    const category = this.store.findCategoryById(dto.categoryId);
    if (!category) {
      throw new NotFoundException(`Category #${dto.categoryId} not found`);
    }
    if (!category.isActive) {
      throw new ConflictException('Cannot create a request for a deactivated category');
    }

    const activeCount = this.countRequesterActiveRequests(requesterId);
    if (activeCount >= MAX_ACTIVE_REQUESTS_PER_REQUESTER) {
      throw new ConflictException(
        `Requester cannot have more than ${MAX_ACTIVE_REQUESTS_PER_REQUESTER} active requests`,
      );
    }

    const now = new Date().toISOString();
    return this.store.createRequest({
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
      statusHistory: [
        {
          oldStatus: null,
          newStatus: RequestStatus.OPEN,
          actorId: requesterId,
          timestamp: now,
          note: 'Request created',
        },
      ],
    });
  }

  list(user: AuthenticatedUser, query: ListRequestsQueryDto) {
    // Step 1: Apply role-based access restriction BEFORE filtering and pagination.
    let visible = this.store.getRequests();
    if (user.role === Role.REQUESTER) {
      visible = visible.filter((r) => r.requesterId === user.id);
    } else if (user.role === Role.TECHNICIAN) {
      visible = visible.filter((r) => r.assignedTechnicianId === user.id);
    }

    // Step 2: Apply combined filters.
    if (query.search && query.search.length > 0) {
      const term = query.search.toLowerCase();
      visible = visible.filter((r) => r.title.toLowerCase().includes(term));
    }
    if (query.categoryId !== undefined) {
      visible = visible.filter((r) => r.categoryId === query.categoryId);
    }
    if (query.status !== undefined) {
      visible = visible.filter((r) => r.status === query.status);
    }
    if (query.priority !== undefined) {
      visible = visible.filter((r) => r.priority === query.priority);
    }

    // Step 3: Sort newest first, using ID descending as tie-breaker.
    const sorted = [...visible].sort((a, b) => {
      const timeDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (timeDiff !== 0) {
        return timeDiff;
      }
      return b.id - a.id;
    });

    // Step 4: Apply pagination.
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const totalItems = sorted.length;
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
    const startIndex = (page - 1) * limit;
    const items = sorted.slice(startIndex, startIndex + limit);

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

  getDetails(id: number, user: AuthenticatedUser) {
    const request = this.store.findRequestById(id);
    if (!request) {
      throw new NotFoundException(`Request #${id} not found`);
    }

    // Check authorization before returning details.
    if (user.role === Role.REQUESTER && request.requesterId !== user.id) {
      throw new ForbiddenException('You can only view your own requests');
    }
    if (user.role === Role.TECHNICIAN && request.assignedTechnicianId !== user.id) {
      throw new ForbiddenException('You can only view requests assigned to you');
    }

    const category = this.store.findCategoryById(request.categoryId) || null;
    const tech = request.assignedTechnicianId
      ? this.store.findUserById(request.assignedTechnicianId)
      : undefined;
    const assignedTechnician = tech
      ? { id: tech.id, fullName: tech.fullName, email: tech.email }
      : null;
    const feedback = this.store.findFeedbackByRequestId(request.id) || null;

    return {
      ...request,
      category,
      assignedTechnician,
      feedback,
    };
  }

  updateOwnOpen(id: number, requesterId: number, dto: UpdateRequestDto): ServiceRequestRecord {
    const hasUpdate =
      dto.title !== undefined ||
      dto.description !== undefined ||
      dto.categoryId !== undefined ||
      dto.building !== undefined ||
      dto.room !== undefined ||
      dto.priority !== undefined;

    if (!hasUpdate) {
      throw new BadRequestException('Update body cannot be empty');
    }

    const request = this.store.findRequestById(id);
    if (!request) {
      throw new NotFoundException(`Request #${id} not found`);
    }

    // Check ownership BEFORE checking current status so unauthorized users get 403.
    if (request.requesterId !== requesterId) {
      throw new ForbiddenException('You can only edit your own requests');
    }

    if (request.status !== RequestStatus.OPEN) {
      throw new ConflictException('Only OPEN requests can be edited');
    }

    if (dto.categoryId !== undefined) {
      const category = this.store.findCategoryById(dto.categoryId);
      if (!category) {
        throw new NotFoundException(`Category #${dto.categoryId} not found`);
      }
      if (!category.isActive) {
        throw new ConflictException('Cannot switch request to a deactivated category');
      }
    }

    const updated = this.store.updateRequest(id, dto);
    return updated!;
  }

  cancelOwnOpen(id: number, requesterId: number): ServiceRequestRecord {
    const request = this.store.findRequestById(id);
    if (!request) {
      throw new NotFoundException(`Request #${id} not found`);
    }

    if (request.requesterId !== requesterId) {
      throw new ForbiddenException('You can only cancel your own requests');
    }

    if (request.status !== RequestStatus.OPEN) {
      throw new ConflictException('Only OPEN requests can be cancelled');
    }

    const now = new Date().toISOString();
    const history = [
      ...request.statusHistory,
      {
        oldStatus: request.status,
        newStatus: RequestStatus.CANCELLED,
        actorId: requesterId,
        timestamp: now,
        note: 'Cancelled by requester',
      },
    ];

    const updated = this.store.updateRequest(id, {
      status: RequestStatus.CANCELLED,
      statusHistory: history,
    });
    return updated!;
  }

  // Synchronous check-and-update prevents concurrent dispatcher calls from exceeding the 3-job cap.
  assign(id: number, dispatcherId: number, dto: AssignRequestDto): ServiceRequestRecord {
    const request = this.store.findRequestById(id);
    if (!request) {
      throw new NotFoundException(`Request #${id} not found`);
    }

    if (request.status !== RequestStatus.OPEN) {
      throw new ConflictException('Only OPEN requests can be assigned');
    }

    const technician = this.store.findUserById(dto.technicianId);
    if (!technician || technician.role !== Role.TECHNICIAN) {
      throw new NotFoundException(`Technician #${dto.technicianId} not found`);
    }

    if (!technician.supportedCategoryIds.includes(request.categoryId)) {
      throw new ConflictException('Technician does not support this request category');
    }

    const activeJobs = this.countTechnicianActiveJobs(technician.id);
    if (activeJobs >= MAX_ACTIVE_JOBS_PER_TECHNICIAN) {
      throw new ConflictException(
        `Technician already has the maximum of ${MAX_ACTIVE_JOBS_PER_TECHNICIAN} active jobs`,
      );
    }

    const now = new Date().toISOString();
    const history = [
      ...request.statusHistory,
      {
        oldStatus: request.status,
        newStatus: RequestStatus.ASSIGNED,
        actorId: dispatcherId,
        timestamp: now,
        note: `Assigned to technician #${technician.id}`,
      },
    ];

    const updated = this.store.updateRequest(id, {
      assignedTechnicianId: technician.id,
      status: RequestStatus.ASSIGNED,
      statusHistory: history,
    });
    return updated!;
  }

  start(id: number, technicianId: number): ServiceRequestRecord {
    const request = this.store.findRequestById(id);
    if (!request) {
      throw new NotFoundException(`Request #${id} not found`);
    }

    if (request.assignedTechnicianId !== technicianId) {
      throw new ForbiddenException('Only the assigned technician can start this request');
    }

    if (request.status !== RequestStatus.ASSIGNED) {
      throw new ConflictException('Only ASSIGNED requests can be started');
    }

    const now = new Date().toISOString();
    const history = [
      ...request.statusHistory,
      {
        oldStatus: request.status,
        newStatus: RequestStatus.IN_PROGRESS,
        actorId: technicianId,
        timestamp: now,
        note: 'Technician started work',
      },
    ];

    const updated = this.store.updateRequest(id, {
      status: RequestStatus.IN_PROGRESS,
      statusHistory: history,
    });
    return updated!;
  }

  resolve(
    id: number,
    technicianId: number,
    dto: ResolveRequestDto,
  ): ServiceRequestRecord {
    const request = this.store.findRequestById(id);
    if (!request) {
      throw new NotFoundException(`Request #${id} not found`);
    }

    if (request.assignedTechnicianId !== technicianId) {
      throw new ForbiddenException('Only the assigned technician can resolve this request');
    }

    if (request.status !== RequestStatus.IN_PROGRESS) {
      throw new ConflictException('Only IN_PROGRESS requests can be resolved');
    }

    const now = new Date().toISOString();
    const history = [
      ...request.statusHistory,
      {
        oldStatus: request.status,
        newStatus: RequestStatus.RESOLVED,
        actorId: technicianId,
        timestamp: now,
        note: dto.resolutionNote,
      },
    ];

    const updated = this.store.updateRequest(id, {
      status: RequestStatus.RESOLVED,
      resolvedByTechnicianId: technicianId,
      statusHistory: history,
    });
    return updated!;
  }

  close(id: number, requesterId: number): ServiceRequestRecord {
    const request = this.store.findRequestById(id);
    if (!request) {
      throw new NotFoundException(`Request #${id} not found`);
    }

    if (request.requesterId !== requesterId) {
      throw new ForbiddenException('Only the original requester can close this request');
    }

    if (request.status !== RequestStatus.RESOLVED) {
      throw new ConflictException('Only RESOLVED requests can be closed');
    }

    const now = new Date().toISOString();
    const history = [
      ...request.statusHistory,
      {
        oldStatus: request.status,
        newStatus: RequestStatus.CLOSED,
        actorId: requesterId,
        timestamp: now,
        note: 'Requester confirmed completion',
      },
    ];

    const updated = this.store.updateRequest(id, {
      status: RequestStatus.CLOSED,
      statusHistory: history,
    });
    return updated!;
  }

  // Note: RESOLVED requests still count as active, so if a requester has 5 active requests
  // (including this RESOLVED one) or 6 total active requests, reopening must still respect the cap of 5.
  reopen(id: number, requesterId: number, dto: ReopenRequestDto): ServiceRequestRecord {
    const request = this.store.findRequestById(id);
    if (!request) {
      throw new NotFoundException(`Request #${id} not found`);
    }

    if (request.requesterId !== requesterId) {
      throw new ForbiddenException('Only the original requester can reopen this request');
    }

    if (request.status !== RequestStatus.RESOLVED) {
      throw new ConflictException('Only RESOLVED requests can be reopened');
    }

    // Reopening from RESOLVED keeps it active; check whether requester has >= 5 OTHER active requests
    // or total active requests would exceed 5. Since this request is RESOLVED (active), checking
    // otherActive >= 5 or totalActive > 5 works identically; checking otherActive >= 5 is exact.
    const otherActiveCount = this.store
      .getRequests()
      .filter(
        (r) =>
          r.id !== request.id &&
          r.requesterId === requesterId &&
          r.status !== RequestStatus.CLOSED &&
          r.status !== RequestStatus.CANCELLED,
      ).length;

    if (otherActiveCount >= MAX_ACTIVE_REQUESTS_PER_REQUESTER) {
      throw new ConflictException(
        `Requester cannot exceed ${MAX_ACTIVE_REQUESTS_PER_REQUESTER} active requests when reopening`,
      );
    }

    const now = new Date().toISOString();
    const history = [
      ...request.statusHistory,
      {
        oldStatus: request.status,
        newStatus: RequestStatus.OPEN,
        actorId: requesterId,
        timestamp: now,
        note: dto.reason,
      },
    ];

    const updated = this.store.updateRequest(id, {
      assignedTechnicianId: null,
      status: RequestStatus.OPEN,
      statusHistory: history,
    });
    return updated!;
  }

  submitFeedback(id: number, requesterId: number, dto: CreateFeedbackDto) {
    const request = this.store.findRequestById(id);
    if (!request) {
      throw new NotFoundException(`Request #${id} not found`);
    }

    if (request.requesterId !== requesterId) {
      throw new ForbiddenException('Only the original requester can submit feedback');
    }

    if (request.status !== RequestStatus.CLOSED) {
      throw new ConflictException('Feedback can only be submitted for CLOSED requests');
    }

    const existing = this.store.findFeedbackByRequestId(id);
    if (existing) {
      throw new ConflictException('Feedback has already been submitted for this request');
    }

    const technicianId = request.resolvedByTechnicianId ?? request.assignedTechnicianId;
    if (!technicianId) {
      throw new ConflictException('No technician recorded for this repair');
    }

    return this.store.createFeedback({
      requestId: id,
      requesterId,
      technicianId,
      rating: dto.rating,
      comment: dto.comment,
    });
  }
}
