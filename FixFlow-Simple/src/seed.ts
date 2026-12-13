import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module';
import { seedDatabase } from './database/seed-database';

// Standalone idempotent seed command (npm.cmd run seed).
async function runSeed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    const dataSource = app.get(DataSource);
    const summary = await seedDatabase(dataSource);

    console.log('FixFlow PostgreSQL seed data initialized:');
    console.log(`- Users: ${summary.usersCount}`);
    console.log(`- Categories: ${summary.categoriesCount}`);
    console.log(`- Requests: ${summary.requestsCount}`);
    console.log(`- Feedbacks: ${summary.feedbacksCount}`);

    console.log('\nSeeded Categories:');
    for (const cat of summary.categories) {
      console.log(`  [${cat.id}] ${cat.name} (active=${cat.isActive})`);
    }

    console.log('\nSeeded Accounts (password for all: Campus123):');
    for (const user of summary.users) {
      console.log(
        `  [${user.id}] ${user.role} | ${user.fullName} | ${user.email} | categories=[${user.supportedCategoryIds.join(', ')}]`,
      );
    }
  } finally {
    await app.close();
  }
}

runSeed();
