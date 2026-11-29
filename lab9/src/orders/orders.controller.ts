import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../common/guards/auth.guard';
import { RequiredFieldsPipe } from '../common/pipes/validation.pipe';
import { OrdersService } from './orders.service';

@Controller()
@UseGuards(AuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('checkout')
  checkout(
    @Body(new RequiredFieldsPipe(['name', 'email', 'address', 'city', 'paymentMethod']))
    body: {
      name?: string;
      email?: string;
      address?: string;
      city?: string;
      paymentMethod?: string;
    },
  ) {
    console.log('[5. Controller] OrdersController.checkout');
    return this.ordersService.checkout(body);
  }

  @Get('orders')
  findAll() {
    console.log('[5. Controller] OrdersController.findAll');
    return this.ordersService.findAll();
  }
}
