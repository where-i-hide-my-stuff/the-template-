import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { CurrentUser, Roles } from '../../auth/auth.guard';
import { IdParam } from '../../common/id';
import { Page } from '../../common/page';
import { OrderInput, OrderStatusInput } from './order.dto';
import { OrdersService } from './orders.service';

type SignedIn = { user: CurrentUser };

@Controller('orders')
export class OrdersController {
  constructor(private orders: OrdersService) {}

  @Get()
  list(@Req() { user }: SignedIn, @Query() page: Page) {
    return this.orders.list(user, page);
  }

  // Where to send a transfer. Empty when the business does not accept transfers
  @Get('payment-info')
  paymentInfo() {
    return { transferInstructions: process.env.PAYMENT_TRANSFER_INSTRUCTIONS ?? '' };
  }

  @Get(':id')
  get(@Req() { user }: SignedIn, @Param() { id }: IdParam) {
    return this.orders.get(user, id);
  }

  @Post()
  create(@Req() { user }: SignedIn, @Body() data: OrderInput) {
    return this.orders.create(user, data);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@Req() { user }: SignedIn, @Param() { id }: IdParam) {
    return this.orders.cancelOwn(user, id);
  }

  @Patch(':id')
  @Roles('ADMIN', 'STAFF')
  setStatus(@Req() { user }: SignedIn, @Param() { id }: IdParam, @Body() { status }: OrderStatusInput) {
    return this.orders.setStatus(user, id, status);
  }
}
