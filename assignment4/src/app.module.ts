import { Logger, MiddlewareConsumer, Module, NestModule, OnModuleInit } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { ReportsModule } from './reports/reports.module';
import { RequestsModule } from './requests/requests.module';
import { UsersModule } from './users/users.module';

// Root module of FixFlow backed by PostgreSQL + TypeORM.
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('DB_HOST'),
        port: Number(config.get<string>('DB_PORT') || 5432),
        username: config.get<string>('DB_USER'),
        password: config.get<string>('DB_PASS'),
        database: config.get<string>('DB_NAME'),
        applicationName: 'FixFlow-NestJS',
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),
    UsersModule,
    AuthModule,
    CategoriesModule,
    RequestsModule,
    ReportsModule,
  ],
})
export class AppModule implements NestModule, OnModuleInit {
  private readonly logger = new Logger(AppModule.name);

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit(): Promise<void> {
    const result = await this.dataSource.query(
      'SELECT current_database() AS db, current_user AS usr, pg_backend_pid() AS pid',
    );
    const info = result[0];
    this.logger.log(
      `PostgreSQL connected: database=${info.db}, user=${info.usr}, pid=${info.pid}`,
    );
  }

  configure(consumer: MiddlewareConsumer): void {
    // Attach RequestIdMiddleware to all routes.
    consumer.apply(RequestIdMiddleware).forRoutes('{*path}');
  }
}
