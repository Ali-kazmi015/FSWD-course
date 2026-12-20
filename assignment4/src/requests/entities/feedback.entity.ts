import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { UserEntity } from '../../users/entities/user.entity';
import { ServiceRequestEntity } from './service-request.entity';

@Entity('feedbacks')
export class FeedbackEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'request_id', type: 'int', unique: true })
  requestId: number;

  @OneToOne(() => ServiceRequestEntity, (request) => request.feedback, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'request_id' })
  request: ServiceRequestEntity;

  @Column({ name: 'requester_id', type: 'int' })
  requesterId: number;

  @ManyToOne(() => UserEntity, (user) => user.submittedFeedbacks, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'requester_id' })
  requester: UserEntity;

  @Column({ name: 'technician_id', type: 'int' })
  technicianId: number;

  @ManyToOne(() => UserEntity, (user) => user.receivedFeedbacks, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'technician_id' })
  technician: UserEntity;

  @Column({ type: 'int' })
  rating: number;

  @Column({ type: 'varchar', length: 500, nullable: true })
  comment: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
