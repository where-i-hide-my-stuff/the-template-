import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Roles } from '../auth/auth.guard';
import { Page } from '../common/page';
import { IdParam, ItemEdit, ItemInput, ItemVersion } from './item.dto';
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
  create(@Req() req: { user: { id: number } }, @Body() data: ItemInput) {
    return this.items.create(req.user.id, data);
  }

  @Patch(':id')
  @Roles('ADMIN', 'STAFF')
  update(@Req() req: { user: { id: number } }, @Param() { id }: IdParam, @Body() data: ItemEdit) {
    return this.items.update(req.user.id, id, data);
  }

  @Delete(':id')
  @Roles('ADMIN', 'STAFF')
  remove(@Req() req: { user: { id: number } }, @Param() { id }: IdParam, @Query() { version }: ItemVersion) {
    return this.items.remove(req.user.id, id, version);
  }
}
