import { BadRequestException, Injectable } from '@nestjs/common';
import { Review, StorageService } from '../storage/storage.service';

@Injectable()
export class ReviewsService {
  constructor(private readonly storage: StorageService) {}

  findAll(): Review[] {
    return this.storage.readData().reviews;
  }

  create(body: { name?: string; rating?: number; comment?: string }): Review {
    const name = String(body?.name || '').trim();
    const rating = Number(body?.rating);
    const comment = String(body?.comment || '').trim();

    if (!name || !comment || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Name, rating (1-5), and comment are required.');
    }

    const data = this.storage.readData();
    const review: Review = { id: Date.now(), name, rating, comment };
    data.reviews.push(review);
    this.storage.writeData(data);

    return review;
  }
}
