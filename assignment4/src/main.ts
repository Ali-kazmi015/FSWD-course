import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  configureApp(app);

  const port = Number(process.env.PORT || 3000);
  await app.listen(port);
  console.log(`FixFlow Assignment 4 API running at http://localhost:${port}/api`);
}

bootstrap();
