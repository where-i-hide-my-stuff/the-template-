import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Header,
  Put,
  StreamableFile,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Public, Roles } from '../../auth/auth.guard';
import { IdParam } from '../../common/id';
import { Page } from '../../common/page';
import { ImageInput, ItemEdit, ItemInput, ItemVersion } from './item.dto';
import { ItemsService } from './items.service';

// Routes and who may use them. Database code is in items.service.ts
// @Public: visitors can look without signing in. Remove it to make the items private
@Controller('items')
export class ItemsController {
  constructor(private items: ItemsService) {}

  @Public()
  @Get()
  list(@Query() page: Page) {
    return this.items.list(page);
  }

  @Public()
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

  @Public()
  @Get(':id/image')
  @Throttle({ default: { limit: 600, ttl: 60_000 } })
  @Header('Cache-Control', 'private, max-age=86400')
  async image(@Param() { id }: IdParam) {
    const image = await this.items.image(id);
    return new StreamableFile(image.data, { type: image.type });
  }

  @Put(':id/image')
  @Roles('ADMIN', 'STAFF')
  setImage(@Req() { user }: { user: CurrentUser }, @Param() { id }: IdParam, @Body() { data }: ImageInput) {
    return this.items.setImage(user.id, id, data);
  }

  @Delete(':id/image')
  @Roles('ADMIN', 'STAFF')
  removeImage(@Req() { user }: { user: CurrentUser }, @Param() { id }: IdParam) {
    return this.items.removeImage(user.id, id);
  }
}
