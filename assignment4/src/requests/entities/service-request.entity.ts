import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CategoryEntity } from '../../categories/entities/category.entity';
import { Priority, RequestStatus } from '../../common/enums';
import { UserEntity } from '../../users/entities/user.entity';
import { FeedbackEntity } from './feedback.entity';
import { StatusHistoryEntity } from './status-history.entity';

@Entity('service_requests')
export class ServiceRequestEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ name: 'category_id', type: 'int' })
  categoryId: number;

  @ManyToOne(() => CategoryEntity, (category) => category.requests, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'category_id' })
  category: CategoryEntity;

  @Column({ type: 'varchar', length: 80 })
  building: string;

  @Column({ type: 'varchar', length: 30 })
  room: string;

  @Column({
    type: 'enum',
    enum: Priority,
    enumName: 'priority_enum',
  })
  priority: Priority;

  @Column({ name: 'requester_id', type: 'int' })
  requesterId: number;

  @ManyToOne(() => UserEntity, (user) => user.submittedRequests, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'requester_id' })
  requester: UserEntity;

  @Column({
    type: 'enum',
    enum: RequestStatus,
    enumName: 'request_status_enum',
    default: RequestStatus.OPEN,
  })
  status: RequestStatus;

  @Column({ name: 'assigned_technician_id', type: 'int', nullable: true })
  assignedTechnicianId: number | null;

  @ManyToOne(() => UserEntity, (user) => user.assignedRequests, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'assigned_technician_id' })
  assignedTechnician: UserEntity | null;

  @Column({ name: 'resolved_by_technician_id', type: 'int', nullable: true })
  resolvedByTechnicianId: number | null;

  @ManyToOne(() => UserEntity, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'resolved_by_technician_id' })
  resolvedByTechnician: UserEntity | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => StatusHistoryEntity, (history) => history.request)
  statusHistory: StatusHistoryEntity[];

  @OneToOne(() => FeedbackEntity, (feedback) => feedback.request)
  feedback: FeedbackEntity;
}
