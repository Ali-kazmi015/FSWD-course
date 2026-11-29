import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import { join } from 'path';

export interface User {
  id: number;
  name: string;
  email: string;
  password: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
}

export interface Review {
  id: number;
  name: string;
  rating: number;
  comment: string;
}

export interface CartItem {
  id: string;
  name: string;
  price: number;
  qty: number;
}

export interface Order {
  id: number;
  name: string;
  email: string;
  address: string;
  city: string;
  paymentMethod: string;
  items: CartItem[];
  total: number;
  createdAt: string;
}

export interface StoreData {
  users: User[];
  products: Product[];
  reviews: Review[];
  cart: CartItem[];
  orders: Order[];
}

@Injectable()
export class StorageService {
  private readonly dataFile = join(__dirname, '..', '..', 'data.json');

  readData(): StoreData {
    return JSON.parse(fs.readFileSync(this.dataFile, 'utf8'));
  }

  writeData(data: StoreData): void {
    fs.writeFileSync(this.dataFile, JSON.stringify(data, null, 2));
  }
}
