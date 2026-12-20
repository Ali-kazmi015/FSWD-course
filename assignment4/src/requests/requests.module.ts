import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoryEntity } from '../categories/entities/category.entity';
import { UserEntity } from '../users/entities/user.entity';
import { UsersModule } from '../users/users.module';
import { FeedbackEntity } from './entities/feedback.entity';
import { ServiceRequestEntity } from './entities/service-request.entity';
import { StatusHistoryEntity } from './entities/status-history.entity';
import { RequestsController } from './requests.controller';
import { RequestsService } from './requests.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ServiceRequestEntity,
      StatusHistoryEntity,
      FeedbackEntity,
      CategoryEntity,
      UserEntity,
    ]),
    UsersModule,
  ],
  controllers: [RequestsController],
  providers: [RequestsService],
  exports: [RequestsService],
})
export class RequestsModule {}
