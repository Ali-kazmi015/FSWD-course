import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Review } from './review.entity';

const SEED_REVIEWS = [
  {
    name: 'Ali Raza',
    rating: 5,
    comment: 'Great quality products and fast delivery. The smart watch works smoothly.',
  },
  {
    name: 'Sara Khan',
    rating: 4,
    comment: 'Reasonable prices and easy checkout process. Will shop again!',
  },
  {
    name: 'Hamza Tariq',
    rating: 5,
    comment: 'Really liked the wireless headphones and sneakers. Highly recommended.',
  },
];

@Injectable()
export class ReviewsService implements OnModuleInit {
  constructor(
    @InjectRepository(Review)
    private readonly reviewRepo: Repository<Review>,
  ) {}

  // Seed initial reviews once when the PostgreSQL table is empty.
  async onModuleInit() {
    const count = await this.reviewRepo.count();
    if (count === 0) {
      await this.reviewRepo.save(SEED_REVIEWS);
    }
  }

  async findAll(): Promise<Review[]> {
    return this.reviewRepo.find();
  }

  async create(body: {
    name?: string;
    rating?: number;
    comment?: string;
  }): Promise<Review> {
    const name = String(body?.name || '').trim();
    const rating = Number(body?.rating);
    const comment = String(body?.comment || '').trim();

    if (!name || !comment || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Name, rating (1-5), and comment are required.');
    }

    const review = this.reviewRepo.create({ name, rating, comment });
    return this.reviewRepo.save(review);
  }
}
