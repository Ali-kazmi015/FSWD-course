import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CartItem, StorageService } from '../storage/storage.service';

@Injectable()
export class CartService {
  constructor(private readonly storage: StorageService) {}

  private summary(cart: CartItem[]) {
    const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
    const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    return { items: cart, totalItems, totalPrice };
  }

  getCart() {
    return this.summary(this.storage.readData().cart);
  }

  addItem(body: { productId?: string; qty?: number }) {
    const productId = String(body?.productId || '').trim();
    const qty = body?.qty === undefined ? 1 : Number(body.qty);

    if (!productId || !Number.isInteger(qty) || qty <= 0) {
      throw new BadRequestException('Valid productId and positive integer qty are required.');
    }

    const data = this.storage.readData();
    const product = data.products.find((p) => p.id === productId);
    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    const existing = data.cart.find((item) => item.id === product.id);
    if (existing) {
      existing.qty += qty;
    } else {
      data.cart.push({
        id: product.id,
        name: product.name,
        price: product.price,
        qty,
      });
    }

    this.storage.writeData(data);
    return this.summary(data.cart);
  }

  updateItem(id: string, body: { qty?: number }) {
    const qty = Number(body?.qty);
    if (!Number.isFinite(qty)) {
      throw new BadRequestException('Valid numeric qty is required.');
    }

    const data = this.storage.readData();
    const index = data.cart.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new NotFoundException('Cart item not found.');
    }

    if (qty <= 0) {
      data.cart.splice(index, 1);
    } else {
      data.cart[index].qty = qty;
    }

    this.storage.writeData(data);
    return this.summary(data.cart);
  }

  removeItem(id: string) {
    const data = this.storage.readData();
    const index = data.cart.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new NotFoundException('Cart item not found.');
    }

    data.cart.splice(index, 1);
    this.storage.writeData(data);
    return this.summary(data.cart);
  }

  clearCart() {
    const data = this.storage.readData();
    data.cart = [];
    this.storage.writeData(data);
    return this.summary(data.cart);
  }
}
