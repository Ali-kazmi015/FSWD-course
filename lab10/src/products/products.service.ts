import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from './product.entity';

const SEED_PRODUCTS: Array<Pick<Product, 'id' | 'name' | 'description' | 'price'>> = [
  {
    id: 'watch',
    name: 'Smart Watch',
    description: 'Track your fitness, calls, and daily notifications effortlessly.',
    price: 50,
  },
  {
    id: 'headphones',
    name: 'Wireless Headphones',
    description: 'Clear stereo sound with comfortable over-ear cushions.',
    price: 40,
  },
  {
    id: 'sneakers',
    name: 'Running Sneakers',
    description: 'Lightweight and breathable shoes built for daily comfort.',
    price: 60,
  },
  {
    id: 'backpack',
    name: 'Backpack',
    description: 'Durable everyday backpack with a padded laptop sleeve.',
    price: 35,
  },
  {
    id: 'lamp',
    name: 'Desk Lamp',
    description: 'Minimal LED desk lamp with adjustable brightness levels.',
    price: 25,
  },
  {
    id: 'speaker',
    name: 'Bluetooth Speaker',
    description: 'Compact portable speaker with rich bass and long battery life.',
    price: 45,
  },
];

@Injectable()
export class ProductsService implements OnModuleInit {
  constructor(
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
  ) {}

  // Seed initial products once when the PostgreSQL table is empty.
  async onModuleInit() {
    const count = await this.productRepo.count();
    if (count === 0) {
      await this.productRepo.save(SEED_PRODUCTS);
    }
  }

  async findAll(): Promise<Product[]> {
    return this.productRepo.find();
  }

  async create(body: {
    name?: string;
    description?: string;
    price?: number;
  }): Promise<Product> {
    const name = String(body?.name || '').trim();
    const price = Number(body?.price);
    const description = String(body?.description || '').trim();

    if (!name || !Number.isFinite(price) || price <= 0) {
      throw new BadRequestException('Valid product name and positive price are required.');
    }

    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const existing = slug ? await this.productRepo.findOneBy({ id: slug }) : null;
    const id = slug && !existing ? slug : String(Date.now());

    const product = this.productRepo.create({ id, name, description, price });
    return this.productRepo.save(product);
  }
}
