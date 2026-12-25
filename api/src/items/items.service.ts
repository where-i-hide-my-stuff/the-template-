import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Page } from '../common/page';
import { PrismaService } from '../database/prisma.service';
import type { ItemEdit, ItemInput } from './item.dto';

@Injectable()
export class ItemsService {
  constructor(private db: PrismaService) {}

  async list({ page, limit }: Page) {
    // Read one extra row to know whether there is a next page
    const rows = await this.db.item.findMany({ orderBy: { id: 'asc' }, skip: (page - 1) * limit, take: limit + 1 });
    return { items: rows.slice(0, limit), hasMore: rows.length > limit };
  }

  async get(id: number) {
    const item = await this.db.item.findUnique({ where: { id } });
    if (!item) throw new NotFoundException();
    return item;
  }

  create(data: ItemInput) {
    return this.db.item.create({ data });
  }

  async update(id: number, { version, ...data }: ItemEdit) {
    // Only save if nobody changed the item since it was loaded
    const [item] = await this.db.item.updateManyAndReturn({
      where: { id, version },
      data: { ...data, version: { increment: 1 } },
    });
    if (!item) throw new ConflictException('Item was changed or deleted. Reload and try again.');
    return item;
  }

  async remove(id: number) {
    const { count } = await this.db.item.deleteMany({ where: { id } });
    if (!count) throw new NotFoundException();
    return { ok: true };
  }
}
