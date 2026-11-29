import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../common/guards/auth.guard';
import { RequiredFieldsPipe } from '../common/pipes/validation.pipe';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll() {
    console.log('[5. Controller] ProductsController.findAll');
    return this.productsService.findAll();
  }

  @Post()
  @UseGuards(AuthGuard)
  create(
    @Body(new RequiredFieldsPipe(['name', 'price']))
    body: { name?: string; description?: string; price?: number },
  ) {
    console.log('[5. Controller] ProductsController.create');
    return this.productsService.create(body);
  }
}
