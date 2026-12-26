import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { audit } from '../common/audit';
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

  // Each change and its audit entry are saved together
  create(actorId: number, data: ItemInput) {
    return this.db.$transaction(async (tx) => {
      const item = await tx.item.create({ data });
      await audit(tx, 'item.created', actorId, item.id);
      return item;
    });
  }

  update(actorId: number, id: number, { version, ...data }: ItemEdit) {
    return this.db.$transaction(async (tx) => {
      // Only save if nobody changed the item since it was loaded
      const [item] = await tx.item.updateManyAndReturn({
        where: { id, version },
        data: { ...data, version: { increment: 1 } },
      });
      if (!item) throw new ConflictException('Item was changed or deleted. Reload and try again.');
      await audit(tx, 'item.updated', actorId, id);
      return item;
    });
  }

  remove(actorId: number, id: number, version: number) {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.item.deleteMany({ where: { id, version } });
      if (!count) {
        if (!(await tx.item.findUnique({ where: { id } }))) throw new NotFoundException();
        throw new ConflictException('Item was changed or deleted. Reload and try again.');
      }
      await audit(tx, 'item.deleted', actorId, id);
      return { ok: true };
    });
  }
}
