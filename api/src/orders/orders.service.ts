import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { audit } from '../common/audit';
import type { CurrentUser } from '../auth/auth.guard';
import type { Page } from '../common/page';
import { PrismaService } from '../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { money, texts } from '../mail/texts';
import type { OrderInput } from './order.dto';
import { orderTotal } from './order.total';

// Staff see every order. Everyone else sees only their own
const visibleTo = (user: CurrentUser) => (user.role === 'CUSTOMER' ? { userId: user.id } : {});

@Injectable()
export class OrdersService {
  constructor(
    private db: PrismaService,
    private mail: MailService,
  ) {}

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

  async create(user: CurrentUser, input: OrderInput) {
    const repeat = await this.findRepeat(user, input);
    if (repeat) return repeat;
    if (input.paymentMethod === 'TRANSFER' && !process.env.PAYMENT_TRANSFER_INSTRUCTIONS) {
      throw new BadRequestException('Payment by transfer is not available');
    }
    try {
      const order = await this.save(user, input);
      this.announce(user.email, order.id, Number(order.totalCents));
      return order;
    } catch (e: unknown) {
      // The same request arrived twice at once: the database let only one through
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const first = await this.findRepeat(user, input);
        if (first) return first;
      }
      throw e;
    }
  }

  // Tells the customer and the business about a new order
  private announce(customer: string, id: number, totalCents: number) {
    const total = money(totalCents);
    this.mail.send(customer, ...texts().orderReceived(id, total));
    const staff = process.env.ORDER_EMAIL || process.env.ADMIN_EMAIL;
    if (staff)
      this.mail.send(staff, ...texts(process.env.MAIL_LANGUAGE || 'en').newOrder(id, total, this.mail.siteUrl));
  }

  private async findRepeat(user: CurrentUser, input: OrderInput) {
    const { requestId, lines } = input;
    const order = await this.db.order.findUnique({
      where: { userId_requestId: { userId: user.id, requestId } },
      include: { lines: true },
    });
    if (!order) return null;
    const fields = ['paymentMethod', 'paymentReference', 'customerName', 'phone', 'address', 'note'] as const;
    const same =
      fields.every((field) => (order[field] ?? '') === (input[field] ?? '')) &&
      order.lines.length === lines.length &&
      lines.every((line) => order.lines.some((l) => l.itemId === line.itemId && l.quantity === line.quantity));
    if (!same) throw new ConflictException('This request id was already used for a different order');
    return order;
  }

  private save(user: CurrentUser, { lines, ...details }: OrderInput) {
    // A transaction: the order and all its lines are saved together, or nothing is
    return this.db.$transaction(async (tx) => {
      const items = await tx.item.findMany({ where: { id: { in: lines.map((line) => line.itemId) } } });
      const data = lines.map(({ itemId, quantity }) => {
        const item = items.find((found) => found.id === itemId);
        if (!item) throw new BadRequestException(`Item ${itemId} does not exist`);
        return { itemId, quantity, name: item.name, priceCents: Number(item.priceCents) };
      });
      const totalCents = orderTotal(data);
      if (!Number.isSafeInteger(totalCents)) throw new BadRequestException('The order total is too large');
      return tx.order.create({
        data: { ...details, userId: user.id, totalCents, lines: { create: data } },
        include: { lines: true },
      });
    });
  }

  // The owner can cancel while the order is still new. After payment, only staff can
  async cancelOwn(user: CurrentUser, id: number) {
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id, userId: user.id, status: 'NEW' },
        data: { status: 'CANCELLED' },
      });
      if (!count) {
        const mine = await tx.order.findFirst({ where: { id, userId: user.id } });
        if (!mine) throw new NotFoundException();
        throw new ConflictException('Only a new order can be cancelled');
      }
      await audit(tx, 'order.status=CANCELLED', user.id, id);
    });
    return this.get(user, id);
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
