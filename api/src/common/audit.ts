import type { Prisma } from '@prisma/client';

export const audit = (db: Prisma.TransactionClient, action: string, actorId: number, targetId = actorId) =>
  db.auditLog.create({ data: { action, actorId, targetId } });
