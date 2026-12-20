import 'dotenv/config';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { CategoryEntity } from '../categories/entities/category.entity';
import { FeedbackEntity } from '../requests/entities/feedback.entity';
import { ServiceRequestEntity } from '../requests/entities/service-request.entity';
import { StatusHistoryEntity } from '../requests/entities/status-history.entity';
import { UserEntity } from '../users/entities/user.entity';
import { InitialFixFlowSchema1700000000000 } from './migrations/1700000000000-InitialFixFlowSchema';

export const ALL_ENTITIES = [
  UserEntity,
  CategoryEntity,
  ServiceRequestEntity,
  StatusHistoryEntity,
  FeedbackEntity,
];

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  username: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  applicationName: 'FixFlow-NestJS',
  synchronize: false,
  entities: ALL_ENTITIES,
  migrations: [InitialFixFlowSchema1700000000000],
});
