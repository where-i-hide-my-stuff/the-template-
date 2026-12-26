import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { OrderStatus } from '@prisma/client';
import { audit } from '../common/audit';
import type { CurrentUser } from '../auth/auth.guard';
import type { Page } from '../common/page';
import { PrismaService } from '../database/prisma.service';
import type { OrderInput } from './order.dto';
import { orderTotal } from './order.total';

// Staff see every order. Everyone else sees only their own
const visibleTo = (user: CurrentUser) => (user.role === 'CUSTOMER' ? { userId: user.id } : {});

@Injectable()
export class OrdersService {
  constructor(private db: PrismaService) {}

  async list(user: CurrentUser, { page, limit }: Page) {
    const rows = await this.db.order.findMany({
      where: visibleTo(user),
      include: { lines: true },
      orderBy: { id: 'desc' },
      skip: (page - 1) * limit,
      take: limit + 1,
    });
    return { items: rows.slice(0, limit), hasMore: rows.length > limit };
  }

  async get(user: CurrentUser, id: number) {
    // Someone else's order answers 404, so ids reveal nothing
    const order = await this.db.order.findFirst({ where: { id, ...visibleTo(user) }, include: { lines: true } });
    if (!order) throw new NotFoundException();
    return order;
  }

  create(user: CurrentUser, { lines }: OrderInput) {
    // A transaction: the order and all its lines are saved together, or nothing is
    return this.db.$transaction(async (tx) => {
      const items = await tx.item.findMany({ where: { id: { in: lines.map((line) => line.itemId) } } });
      const data = lines.map(({ itemId, quantity }) => {
        const item = items.find((found) => found.id === itemId);
        if (!item) throw new BadRequestException(`Item ${itemId} does not exist`);
        return { itemId, quantity, name: item.name, priceCents: item.priceCents };
      });
      const totalCents = orderTotal(data);
      if (totalCents > 2147483647) throw new BadRequestException('The order total is too large');
      return tx.order.create({
        data: { userId: user.id, totalCents, lines: { create: data } },
        include: { lines: true },
      });
    });
  }

  async setStatus(user: CurrentUser, id: number, status: OrderStatus) {
    await this.get(user, id);
    // NEW can become PAID or CANCELLED, PAID can only be CANCELLED
    const from: OrderStatus[] = status === 'PAID' ? ['NEW'] : ['NEW', 'PAID'];
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({ where: { id, status: { in: from } }, data: { status } });
      if (!count) throw new ConflictException('The order cannot be changed to this status');
      await audit(tx, `order.status=${status}`, user.id, id);
    });
    return this.get(user, id);
  }
}
