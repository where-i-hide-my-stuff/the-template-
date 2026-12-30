import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { lockAdmins, requireAnAdmin } from '../common/admins';
import { audit } from '../common/audit';
import { type Page, pageQuery, toPage } from '../common/page';
import { PrismaService } from '../database/prisma.service';
import type { UserEdit } from './user.dto';

// Never select the password hash
const fields = { id: true, email: true, role: true, disabled: true, emailVerified: true } as const;

@Injectable()
export class UsersService {
  private log = new Logger('Users');

  constructor(private db: PrismaService) {}

  async list(page: Page) {
    return toPage(await this.db.user.findMany({ ...pageQuery(page, 'asc', {}), select: fields }), page);
  }

  // Newest first
  async auditLog(page: Page) {
    const { items: rows, hasMore } = toPage(await this.db.auditLog.findMany(pageQuery(page, 'desc', {})), page);
    const actors = await this.db.user.findMany({
      where: { id: { in: rows.map((entry) => entry.actorId) } },
      select: { id: true, email: true },
    });
    const emails = new Map(actors.map((user) => [user.id, user.email]));
    const items = rows.map((entry) => ({ ...entry, actorEmail: emails.get(entry.actorId) ?? null }));
    return { items, hasMore };
  }

  async update(adminId: number, id: number, { role, disabled }: UserEdit) {
    // Stops an admin from locking themselves out
    if (id === adminId)
      throw new BadRequestException({ code: 'OWN_ACCOUNT', message: 'You cannot change your own account here' });
    const target = await this.db.user.findUnique({ where: { id }, select: { email: true } });
    if (target?.email.endsWith('@deleted.invalid'))
      throw new BadRequestException({ code: 'ACCOUNT_DELETED', message: 'This account was deleted' });
    // The change and its audit entry are saved together, or not at all
    const user = await this.db.$transaction(async (tx) => {
      await lockAdmins(tx);
      const changed = await tx.user.update({
        where: { id },
        // Disabling also ends the user's sessions for good
        data: { role, disabled, ...(disabled && { tokenVersion: { increment: 1 } }) },
        select: fields,
      });
      await requireAnAdmin(tx);
      await audit(tx, `user.changed role=${changed.role} disabled=${changed.disabled}`, adminId, id);
      return changed;
    });
    this.log.log(`user=${id} changed by admin=${adminId} role=${user.role} disabled=${user.disabled}`);
    return user;
  }
}
