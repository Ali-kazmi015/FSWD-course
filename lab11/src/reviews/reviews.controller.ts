import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../common/guards/auth.guard';
import { RequiredFieldsPipe } from '../common/pipes/validation.pipe';
import { ReviewsService } from './reviews.service';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  findAll() {
    console.log('[5. Controller] ReviewsController.findAll');
    return this.reviewsService.findAll();
  }

  @Post()
  @UseGuards(AuthGuard)
  create(
    @Body(new RequiredFieldsPipe(['name', 'rating', 'comment']))
    body: { name?: string; rating?: number; comment?: string },
  ) {
    console.log('[5. Controller] ReviewsController.create');
    return this.reviewsService.create(body);
  }
}
