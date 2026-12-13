import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { RequestStatus } from '../../common/enums';
import { UserEntity } from '../../users/entities/user.entity';
import { ServiceRequestEntity } from './service-request.entity';

@Entity('status_histories')
export class StatusHistoryEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'request_id', type: 'int' })
  requestId: number;

  @ManyToOne(() => ServiceRequestEntity, (request) => request.statusHistory, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'request_id' })
  request: ServiceRequestEntity;

  @Column({
    name: 'old_status',
    type: 'enum',
    enum: RequestStatus,
    enumName: 'request_status_enum',
    nullable: true,
  })
  oldStatus: RequestStatus | null;

  @Column({
    name: 'new_status',
    type: 'enum',
    enum: RequestStatus,
    enumName: 'request_status_enum',
  })
  newStatus: RequestStatus;

  @Column({ name: 'actor_id', type: 'int' })
  actorId: number;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'actor_id' })
  actor: UserEntity;

  @CreateDateColumn({ type: 'timestamptz' })
  timestamp: Date;

  @Column({ type: 'text', nullable: true })
  note: string | null;
}
