import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  qty: number;
}

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column()
  email: string;

  @Column()
  address: string;

  @Column()
  city: string;

  @Column()
  paymentMethod: string;

  @Column({ type: 'jsonb' })
  items: OrderItem[];

  @Column('float')
  total: number;

  @CreateDateColumn()
  createdAt: Date;
}
