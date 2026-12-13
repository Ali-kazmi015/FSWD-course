import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('cart_items')
export class CartItem {
  @PrimaryColumn()
  id: string;

  @Column()
  name: string;

  @Column('float')
  price: number;

  @Column('int')
  qty: number;
}
