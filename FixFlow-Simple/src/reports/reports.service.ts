import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CategoryEntity } from '../categories/entities/category.entity';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { RequestStatus, UserRole } from '../common/enums';
import { FeedbackEntity } from '../requests/entities/feedback.entity';
import { ServiceRequestEntity } from '../requests/entities/service-request.entity';
import { UserEntity } from '../users/entities/user.entity';

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(ServiceRequestEntity)
    private readonly requestRepo: Repository<ServiceRequestEntity>,
    @InjectRepository(CategoryEntity)
    private readonly categoryRepo: Repository<CategoryEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(FeedbackEntity)
    private readonly feedbackRepo: Repository<FeedbackEntity>,
  ) {}

  private countByStatus(requests: ServiceRequestEntity[]): Record<RequestStatus, number> {
    const counts: Record<RequestStatus, number> = {
      [RequestStatus.OPEN]: 0,
      [RequestStatus.ASSIGNED]: 0,
      [RequestStatus.IN_PROGRESS]: 0,
      [RequestStatus.RESOLVED]: 0,
      [RequestStatus.CLOSED]: 0,
      [RequestStatus.CANCELLED]: 0,
    };

    for (const req of requests) {
      counts[req.status] += 1;
    }

    return counts;
  }

  private getTechnicianRatingStats(
    feedbacks: FeedbackEntity[],
    technicianId: number,
  ) {
    const techFeedbacks = feedbacks.filter((f) => f.technicianId === technicianId);
    const feedbackCount = techFeedbacks.length;

    if (feedbackCount === 0) {
      return { feedbackCount: 0, averageRating: null };
    }

    const total = techFeedbacks.reduce((sum, f) => sum + f.rating, 0);
    const averageRating = Number((total / feedbackCount).toFixed(2));
    return { feedbackCount, averageRating };
  }

  private formatSummaryRequest(req: ServiceRequestEntity) {
    return {
      id: req.id,
      title: req.title,
      description: req.description,
      categoryId: req.categoryId,
      building: req.building,
      room: req.room,
      priority: req.priority,
      requesterId: req.requesterId,
      status: req.status,
      assignedTechnicianId: req.assignedTechnicianId,
      resolvedByTechnicianId: req.resolvedByTechnicianId,
      createdAt: req.createdAt.toISOString(),
      updatedAt: req.updatedAt.toISOString(),
    };
  }

  async getDashboard(user: AuthenticatedUser) {
    if (user.role === UserRole.REQUESTER) {
      const ownRequests = await this.requestRepo.find({
        where: { requesterId: user.id },
        order: { createdAt: 'DESC', id: 'DESC' },
      });

      return {
        role: UserRole.REQUESTER,
        totalRequests: ownRequests.length,
        countsByStatus: this.countByStatus(ownRequests),
        recentRequests: ownRequests.slice(0, 5).map((r) => this.formatSummaryRequest(r)),
      };
    }

    if (user.role === UserRole.TECHNICIAN) {
      const [assigned, techFeedbacks] = await Promise.all([
        this.requestRepo.find({ where: { assignedTechnicianId: user.id } }),
        this.feedbackRepo.find({ where: { technicianId: user.id } }),
      ]);

      const countsByStatus = this.countByStatus(assigned);
      const activeJobs =
        countsByStatus[RequestStatus.ASSIGNED] +
        countsByStatus[RequestStatus.IN_PROGRESS];
      const ratingStats = this.getTechnicianRatingStats(techFeedbacks, user.id);

      return {
        role: UserRole.TECHNICIAN,
        totalAssignedRequests: assigned.length,
        activeJobs,
        countsByStatus,
        feedbackCount: ratingStats.feedbackCount,
        averageRating: ratingStats.averageRating,
      };
    }

    // Dispatcher sees overall counts, unassigned OPEN requests, category counts,
    // and each technician's workload and rating summary (never exposing passwordHash).
    const [allRequests, categories, technicians, allFeedbacks] = await Promise.all([
      this.requestRepo.find({ order: { createdAt: 'DESC', id: 'DESC' } }),
      this.categoryRepo.find({ order: { id: 'ASC' } }),
      this.userRepo.find({
        where: { role: UserRole.TECHNICIAN },
        relations: { supportedCategories: true },
        order: { id: 'ASC' },
      }),
      this.feedbackRepo.find(),
    ]);

    const countsByStatus = this.countByStatus(allRequests);
    const unassignedOpenRequests = allRequests
      .filter((r) => r.status === RequestStatus.OPEN && r.assignedTechnicianId === null)
      .map((r) => this.formatSummaryRequest(r));

    const countsByCategory = categories.map((cat) => ({
      categoryId: cat.id,
      categoryName: cat.name,
      isActive: cat.isActive,
      requestCount: allRequests.filter((r) => r.categoryId === cat.id).length,
    }));

    const technicianSummaries = technicians.map((tech) => {
      const techRequests = allRequests.filter((r) => r.assignedTechnicianId === tech.id);
      const techStatusCounts = this.countByStatus(techRequests);
      const activeWorkload =
        techStatusCounts[RequestStatus.ASSIGNED] +
        techStatusCounts[RequestStatus.IN_PROGRESS];
      const ratingStats = this.getTechnicianRatingStats(allFeedbacks, tech.id);

      return {
        technicianId: tech.id,
        fullName: tech.fullName,
        email: tech.email,
        supportedCategoryIds: (tech.supportedCategories ?? [])
          .map((c) => c.id)
          .sort((a, b) => a - b),
        activeWorkload,
        countsByStatus: techStatusCounts,
        feedbackCount: ratingStats.feedbackCount,
        averageRating: ratingStats.averageRating,
      };
    });

    return {
      role: UserRole.DISPATCHER,
      totalRequests: allRequests.length,
      countsByStatus,
      countsByCategory,
      unassignedOpenCount: unassignedOpenRequests.length,
      unassignedOpenRequests,
      technicianSummaries,
    };
  }
}
