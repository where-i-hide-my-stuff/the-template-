import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrdersData } from './orders.data';
import { OrdersService } from './orders.service';

@Module({ controllers: [OrdersController], providers: [OrdersService, OrdersData] })
export class OrdersModule {}
