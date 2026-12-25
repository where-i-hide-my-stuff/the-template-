import { Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { Roles } from './auth.guard';
import { Page } from './page';
import { PrismaService } from './prisma.service';

class ItemInput {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString() @MinLength(1) @MaxLength(100)
  name: string;

  @IsInt() @Min(0) @Max(100_000_000)
  priceCents: number;
}

class IdParam {
  // Larger numbers do not fit in the database column
  @Type(() => Number) @IsInt() @Min(1) @Max(2147483647)
  id: number;
}

class ItemEdit extends ItemInput {
  @IsInt() @Min(0)
  version: number;
}

@Controller('items')
export class ItemsController {
  constructor(private db: PrismaService) {}

  @Get()
  list(@Query() { page, limit }: Page) {
    return this.db.item.findMany({ orderBy: { id: 'asc' }, skip: (page - 1) * limit, take: limit });
  }

  @Post()
  @Roles('ADMIN', 'STAFF')
  create(@Body() data: ItemInput) {
    return this.db.item.create({ data });
  }

  @Patch(':id')
  @Roles('ADMIN', 'STAFF')
  async update(@Param() { id }: IdParam, @Body() { version, ...data }: ItemEdit) {
    // Only save if nobody changed the item since it was loaded
    const { count } = await this.db.item.updateMany({ where: { id, version }, data: { ...data, version: { increment: 1 } } });
    if (!count) throw new ConflictException('Item was changed or deleted. Reload and try again.');
    return { ok: true };
  }

  @Delete(':id')
  @Roles('ADMIN', 'STAFF')
  async remove(@Param() { id }: IdParam) {
    const { count } = await this.db.item.deleteMany({ where: { id } });
    if (!count) throw new NotFoundException();
    return { ok: true };
  }
}
