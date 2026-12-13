import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { RequiredFieldsPipe } from '../common/pipes/validation.pipe';
import { CartService } from './cart.service';

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  getCart() {
    console.log('[5. Controller] CartController.getCart');
    return this.cartService.getCart();
  }

  @Post()
  addItem(
    @Body(new RequiredFieldsPipe(['productId']))
    body: { productId?: string; qty?: number },
  ) {
    console.log('[5. Controller] CartController.addItem');
    return this.cartService.addItem(body);
  }

  @Put(':id')
  updateItem(
    @Param('id') id: string,
    @Body(new RequiredFieldsPipe(['qty']))
    body: { qty?: number },
  ) {
    console.log('[5. Controller] CartController.updateItem');
    return this.cartService.updateItem(id, body);
  }

  @Delete(':id')
  removeItem(@Param('id') id: string) {
    console.log('[5. Controller] CartController.removeItem');
    return this.cartService.removeItem(id);
  }

  @Delete()
  clearCart() {
    console.log('[5. Controller] CartController.clearCart');
    return this.cartService.clearCart();
  }
}
