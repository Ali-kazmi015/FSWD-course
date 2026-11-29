import { Body, Controller, Get, Post } from '@nestjs/common';
import { OrdersService } from './orders.service';

@Controller()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('checkout')
  checkout(
    @Body()
    body: {
      name?: string;
      email?: string;
      address?: string;
      city?: string;
      paymentMethod?: string;
    },
  ) {
    return this.ordersService.checkout(body);
  }

  @Get('orders')
  findAll() {
    return this.ordersService.findAll();
  }
}
