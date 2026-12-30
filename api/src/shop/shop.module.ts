import { Module } from '@nestjs/common';
import { ItemsModule } from './items/items.module';
import { OrdersModule } from './orders/orders.module';

// Items and orders. The general parts never use code from this folder, so a project can do without it:
// npm run new-project -- <folder> "<name>" --no-shop
@Module({ imports: [ItemsModule, OrdersModule] })
export class ShopModule {}
