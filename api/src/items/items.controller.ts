import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Roles } from '../auth/auth.guard';
import { Page } from '../common/page';
import { IdParam, ItemEdit, ItemInput } from './item.dto';
import { ItemsService } from './items.service';

// Routes and who may use them. Database code is in items.service.ts
@Controller('items')
export class ItemsController {
  constructor(private items: ItemsService) {}

  @Get()
  list(@Query() page: Page) {
    return this.items.list(page);
  }

  @Get(':id')
  get(@Param() { id }: IdParam) {
    return this.items.get(id);
  }

  @Post()
  @Roles('ADMIN', 'STAFF')
  create(@Body() data: ItemInput) {
    return this.items.create(data);
  }

  @Patch(':id')
  @Roles('ADMIN', 'STAFF')
  update(@Param() { id }: IdParam, @Body() data: ItemEdit) {
    return this.items.update(id, data);
  }

  @Delete(':id')
  @Roles('ADMIN', 'STAFF')
  remove(@Param() { id }: IdParam) {
    return this.items.remove(id);
  }
}
