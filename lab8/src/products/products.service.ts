import { BadRequestException, Injectable } from '@nestjs/common';
import { Product, StorageService } from '../storage/storage.service';

@Injectable()
export class ProductsService {
  constructor(private readonly storage: StorageService) {}

  findAll(): Product[] {
    return this.storage.readData().products;
  }

  create(body: { name?: string; description?: string; price?: number }): Product {
    const name = String(body?.name || '').trim();
    const price = Number(body?.price);
    const description = String(body?.description || '').trim();

    if (!name || !Number.isFinite(price) || price <= 0) {
      throw new BadRequestException('Valid product name and positive price are required.');
    }

    const data = this.storage.readData();
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const id =
      slug && !data.products.some((p) => p.id === slug) ? slug : String(Date.now());

    const product: Product = { id, name, description, price };
    data.products.push(product);
    this.storage.writeData(data);

    return product;
  }
}
