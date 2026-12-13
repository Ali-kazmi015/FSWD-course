import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CartItem } from '../cart/cart-item.entity';
import { Order } from './order.entity';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
    @InjectRepository(CartItem)
    private readonly cartRepo: Repository<CartItem>,
  ) {}

  async checkout(body: {
    name?: string;
    email?: string;
    address?: string;
    city?: string;
    paymentMethod?: string;
  }) {
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim();
    const address = String(body?.address || '').trim();
    const city = String(body?.city || '').trim();
    const paymentMethod = String(body?.paymentMethod || '').trim();

    if (!name || !email || !address || !city || !paymentMethod) {
      throw new BadRequestException('All checkout fields are required.');
    }

    const cartItems = await this.cartRepo.find();
    if (cartItems.length === 0) {
      throw new BadRequestException('Cart is empty.');
    }

    const total = cartItems.reduce((sum, item) => sum + item.price * item.qty, 0);
    const items = cartItems.map((item) => ({
      id: item.id,
      name: item.name,
      price: item.price,
      qty: item.qty,
    }));

    const order = this.orderRepo.create({
      name,
      email,
      address,
      city,
      paymentMethod,
      items,
      total,
    });

    const savedOrder = await this.orderRepo.save(order);
    await this.cartRepo.clear();

    return {
      message: 'Order placed successfully',
      order: savedOrder,
    };
  }

  async findAll(): Promise<Order[]> {
    return this.orderRepo.find({ order: { id: 'DESC' } });
  }
}
