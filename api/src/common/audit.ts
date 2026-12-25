import type { PrismaService } from '../database/prisma.service';

export const audit = (db: PrismaService, action: string, actorId: number, targetId = actorId) =>
  db.auditLog.create({ data: { action, actorId, targetId } });
