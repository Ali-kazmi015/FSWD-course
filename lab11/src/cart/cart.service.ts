import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from '../products/product.entity';
import { CartItem } from './cart-item.entity';

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(CartItem)
    private readonly cartRepo: Repository<CartItem>,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
  ) {}

  private summary(items: CartItem[]) {
    const totalItems = items.reduce((sum, item) => sum + item.qty, 0);
    const totalPrice = items.reduce((sum, item) => sum + item.price * item.qty, 0);
    return { items, totalItems, totalPrice };
  }

  async getCart() {
    const items = await this.cartRepo.find();
    return this.summary(items);
  }

  async addItem(body: { productId?: string; qty?: number }) {
    const productId = String(body?.productId || '').trim();
    const qty = body?.qty === undefined ? 1 : Number(body.qty);

    if (!productId || !Number.isInteger(qty) || qty <= 0) {
      throw new BadRequestException('Valid productId and positive integer qty are required.');
    }

    const product = await this.productRepo.findOneBy({ id: productId });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    const existing = await this.cartRepo.findOneBy({ id: product.id });
    if (existing) {
      existing.qty += qty;
      await this.cartRepo.save(existing);
    } else {
      const item = this.cartRepo.create({
        id: product.id,
        name: product.name,
        price: product.price,
        qty,
      });
      await this.cartRepo.save(item);
    }

    return this.getCart();
  }

  async updateItem(id: string, body: { qty?: number }) {
    const qty = Number(body?.qty);
    if (!Number.isFinite(qty)) {
      throw new BadRequestException('Valid numeric qty is required.');
    }

    const existing = await this.cartRepo.findOneBy({ id });
    if (!existing) {
      throw new NotFoundException('Cart item not found.');
    }

    if (qty <= 0) {
      await this.cartRepo.delete({ id });
    } else {
      existing.qty = qty;
      await this.cartRepo.save(existing);
    }

    return this.getCart();
  }

  async removeItem(id: string) {
    const existing = await this.cartRepo.findOneBy({ id });
    if (!existing) {
      throw new NotFoundException('Cart item not found.');
    }

    await this.cartRepo.delete({ id });
    return this.getCart();
  }

  async clearCart() {
    await this.cartRepo.clear();
    return this.summary([]);
  }
}
