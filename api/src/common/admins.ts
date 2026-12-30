import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

// Changes to admins wait for each other, so two at the same moment cannot remove every admin
export const lockAdmins = (tx: Prisma.TransactionClient) => tx.$executeRaw`SELECT pg_advisory_xact_lock(1001)`;

// Call after the change, inside the same transaction: throwing undoes it
export async function requireAnAdmin(tx: Prisma.TransactionClient) {
  const admins = await tx.user.count({ where: { role: 'ADMIN', disabled: false } });
  if (!admins) throw new BadRequestException({ code: 'LAST_ADMIN', message: 'At least one active admin is needed' });
}
