import { BadRequestException, Injectable } from '@nestjs/common';
import { Order, StorageService } from '../storage/storage.service';

@Injectable()
export class OrdersService {
  constructor(private readonly storage: StorageService) {}

  checkout(body: {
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

    const data = this.storage.readData();
    if (data.cart.length === 0) {
      throw new BadRequestException('Cart is empty.');
    }

    const total = data.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const order: Order = {
      id: Date.now(),
      name,
      email,
      address,
      city,
      paymentMethod,
      items: data.cart,
      total,
      createdAt: new Date().toISOString(),
    };

    data.orders.push(order);
    data.cart = [];
    this.storage.writeData(data);

    return {
      message: 'Order placed successfully',
      order,
    };
  }

  findAll(): Order[] {
    return this.storage.readData().orders;
  }
}
