import { BadRequestException, Injectable } from '@nestjs/common';
import { Features } from '../../common/features';
import { PrismaService } from '../../database/prisma.service';

// Orders hold personal data. When the account is deleted the order stays, without the person
@Injectable()
export class OrdersData {
  constructor(db: PrismaService, features: Features) {
    features.personalData.push({
      read: async ({ id }) => ({
        orders: await db.order.findMany({ where: { userId: id }, include: { lines: true } }),
      }),
      erase: async (tx, { id }) => {
        // An open order still needs the name, phone and address
        const open = await tx.order.count({ where: { userId: id, status: { in: ['NEW', 'PAID'] } } });
        if (open)
          throw new BadRequestException({
            code: 'OPEN_ORDERS',
            message: 'You have open orders. Cancel them or wait for delivery first.',
          });
        await tx.order.updateMany({
          where: { userId: id },
          data: { customerName: null, phone: null, address: null, note: null, paymentReference: null },
        });
      },
    });
  }
}
