import {
  Column,
  CreateDateColumn,
  Entity,
  JoinTable,
  ManyToMany,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { CategoryEntity } from '../../categories/entities/category.entity';
import { UserRole } from '../../common/enums';
import { FeedbackEntity } from '../../requests/entities/feedback.entity';
import { ServiceRequestEntity } from '../../requests/entities/service-request.entity';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'full_name', type: 'varchar', length: 80 })
  fullName: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash: string;

  @Column({
    type: 'enum',
    enum: UserRole,
    enumName: 'user_role_enum',
    default: UserRole.REQUESTER,
  })
  role: UserRole;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToMany(() => CategoryEntity, (category) => category.technicians)
  @JoinTable({
    name: 'user_supported_categories',
    joinColumn: { name: 'user_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'category_id', referencedColumnName: 'id' },
  })
  supportedCategories: CategoryEntity[];

  @OneToMany(() => ServiceRequestEntity, (request) => request.requester)
  submittedRequests: ServiceRequestEntity[];

  @OneToMany(() => ServiceRequestEntity, (request) => request.assignedTechnician)
  assignedRequests: ServiceRequestEntity[];

  @OneToMany(() => FeedbackEntity, (feedback) => feedback.requester)
  submittedFeedbacks: FeedbackEntity[];

  @OneToMany(() => FeedbackEntity, (feedback) => feedback.technician)
  receivedFeedbacks: FeedbackEntity[];
}
