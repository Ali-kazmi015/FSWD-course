import { Inject, Injectable } from '@nestjs/common';
import { RequestStatus } from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';
import { FIXFLOW_STORE } from '../storage/storage.constants';
import { FixFlowStore, ServiceRequestRecord } from '../storage/storage.interface';

@Injectable()
export class ReportsService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  private countByStatus(requests: ServiceRequestRecord[]): Record<RequestStatus, number> {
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

  getDashboard(userId: number, role: string) {
    const allRequests = this.store.getRequests();

    if (role === Role.REQUESTER) {
      const ownRequests = allRequests.filter((r) => r.requesterId === userId);
      return {
        role: Role.REQUESTER,
        totalRequests: ownRequests.length,
        countsByStatus: this.countByStatus(ownRequests),
      };
    }

    if (role === Role.TECHNICIAN) {
      const assignedRequests = allRequests.filter((r) => r.assignedTechnicianId === userId);
      const countsByStatus = this.countByStatus(assignedRequests);
      const activeWorkload =
        countsByStatus[RequestStatus.ASSIGNED] + countsByStatus[RequestStatus.IN_PROGRESS];

      return {
        role: Role.TECHNICIAN,
        totalAssignedRequests: assignedRequests.length,
        activeWorkload,
        countsByStatus,
      };
    }

    // Dispatcher sees system-wide counts by status, by category, and technician workloads + ratings.
    const countsByStatus = this.countByStatus(allRequests);
    const categories = this.store.getCategories();
    const countsByCategory = categories.map((cat) => ({
      categoryId: cat.id,
      categoryName: cat.name,
      isActive: cat.isActive,
      requestCount: allRequests.filter((r) => r.categoryId === cat.id).length,
    }));

    const technicians = this.store
      .getUsers()
      .filter((u) => u.role === Role.TECHNICIAN);
    const allFeedbacks = this.store.getFeedbacks();

    const technicianWorkloads = technicians.map((tech) => {
      const techRequests = allRequests.filter((r) => r.assignedTechnicianId === tech.id);
      const techStatusCounts = this.countByStatus(techRequests);
      const activeWorkload =
        techStatusCounts[RequestStatus.ASSIGNED] + techStatusCounts[RequestStatus.IN_PROGRESS];

      const techFeedbacks = allFeedbacks.filter((f) => f.technicianId === tech.id);
      const feedbackCount = techFeedbacks.length;
      const averageRating =
        feedbackCount === 0
          ? null
          : Number(
              (
                techFeedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbackCount
              ).toFixed(2),
            );

      return {
        technicianId: tech.id,
        fullName: tech.fullName,
        email: tech.email,
        supportedCategoryIds: [...tech.supportedCategoryIds],
        activeWorkload,
        assignedCount: techStatusCounts[RequestStatus.ASSIGNED],
        inProgressCount: techStatusCounts[RequestStatus.IN_PROGRESS],
        resolvedCount: techStatusCounts[RequestStatus.RESOLVED],
        closedCount: techStatusCounts[RequestStatus.CLOSED],
        feedbackCount,
        averageRating,
      };
    });

    return {
      role: Role.DISPATCHER,
      totalRequests: allRequests.length,
      countsByStatus,
      countsByCategory,
      technicianWorkloads,
    };
  }
}
