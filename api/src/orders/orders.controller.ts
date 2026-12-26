import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/auth.guard';
import { Page } from '../common/page';
import { OrderId, OrderInput, OrderStatusInput } from './order.dto';
import { OrdersService } from './orders.service';

type SignedIn = { user: CurrentUser };

@Controller('orders')
export class OrdersController {
  constructor(private orders: OrdersService) {}

  @Get()
  list(@Req() { user }: SignedIn, @Query() page: Page) {
    return this.orders.list(user, page);
  }

  @Get(':id')
  get(@Req() { user }: SignedIn, @Param() { id }: OrderId) {
    return this.orders.get(user, id);
  }

  @Post()
  create(@Req() { user }: SignedIn, @Body() data: OrderInput) {
    return this.orders.create(user, data);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@Req() { user }: SignedIn, @Param() { id }: OrderId) {
    return this.orders.cancelOwn(user, id);
  }

  @Patch(':id')
  @Roles('ADMIN', 'STAFF')
  setStatus(@Req() { user }: SignedIn, @Param() { id }: OrderId, @Body() { status }: OrderStatusInput) {
    return this.orders.setStatus(user, id, status);
  }
}
