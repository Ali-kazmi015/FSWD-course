import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { FIXFLOW_STORE } from './storage/storage.constants';
import { FixFlowStore } from './storage/storage.interface';

async function runSeed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const store = app.get<FixFlowStore>(FIXFLOW_STORE);

  store.resetAndSeed();

  console.log('FixFlow seed completed:');
  console.log(`- Users: ${store.getUsers().length}`);
  console.log(`- Categories: ${store.getCategories().length}`);
  console.log(`- Service Requests: ${store.getRequests().length}`);
  console.log(`- Feedbacks: ${store.getFeedbacks().length}`);
  console.log('\nDemo accounts (password for all: Campus123):');
  for (const user of store.getUsers()) {
    console.log(`  [${user.role}] ${user.email} (id=${user.id})`);
  }
  console.log('\nNote: FixFlow uses in-memory storage; server restarts re-initialize seed data.');

  await app.close();
}

runSeed();
