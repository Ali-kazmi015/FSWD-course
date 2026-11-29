import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { CartService } from './cart.service';

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  getCart() {
    return this.cartService.getCart();
  }

  @Post()
  addItem(@Body() body: { productId?: string; qty?: number }) {
    return this.cartService.addItem(body);
  }

  @Put(':id')
  updateItem(@Param('id') id: string, @Body() body: { qty?: number }) {
    return this.cartService.updateItem(id, body);
  }

  @Delete(':id')
  removeItem(@Param('id') id: string) {
    return this.cartService.removeItem(id);
  }

  @Delete()
  clearCart() {
    return this.cartService.clearCart();
  }
}
