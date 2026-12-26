import { BadRequestException, Injectable } from '@nestjs/common';
import { compare, hash } from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { lockAdmins, requireAnAdmin } from '../common/admins';
import { audit } from '../common/audit';
import { PrismaService } from '../database/prisma.service';
import { open, seal } from './secret-box';
import { matchStep, newSecret } from './totp';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

// Two-factor login, data export and account deletion
@Injectable()
export class AccountService {
  constructor(private db: PrismaService) {}

  private async confirm(id: number, password: string) {
    const user = await this.db.user.findUniqueOrThrow({ where: { id } });
    if (!(await compare(password, user.password))) throw new BadRequestException('Password is incorrect');
    return user;
  }

  // Each code works only once
  async useCode(user: { id: number; totpSecret: string | null }, code = '') {
    // 20 characters, or 10 for codes given out by earlier versions
    if (code.length === 20 || code.length === 10) {
      // Checked and removed in one step, so two sign-ins at the same moment cannot undo each other
      const used = sha256(code);
      const count = await this.db.$executeRaw`
        UPDATE "User" SET "backupCodes" = array_remove("backupCodes", ${used})
        WHERE "id" = ${user.id} AND ${used} = ANY("backupCodes")`;
      return count === 1;
    }
    const step = user.totpSecret && code.length === 6 ? matchStep(open(user.totpSecret), code) : undefined;
    if (step === undefined) return false;
    const { count } = await this.db.user.updateMany({
      where: { id: user.id, totpLastStep: { lt: step } },
      data: { totpLastStep: step },
    });
    return count === 1;
  }

  async setup(id: number, password: string) {
    const user = await this.confirm(id, password);
    if (user.totpEnabled) throw new BadRequestException('Two-factor login is already on');
    const secret = newSecret();
    await this.db.user.update({ where: { id }, data: { totpSecret: seal(secret) } });
    return { secret };
  }

  async enable(id: number, code: string) {
    const user = await this.db.user.findUniqueOrThrow({ where: { id } });
    if (user.totpEnabled) throw new BadRequestException('Two-factor login is already on');
    if (!(await this.useCode(user, code))) throw new BadRequestException('Wrong code');
    // Long enough that a leaked database does not let anyone guess them
    const codes = Array.from({ length: 8 }, () => randomBytes(10).toString('hex'));
    await this.db.user.update({ where: { id }, data: { totpEnabled: true, backupCodes: codes.map(sha256) } });
    await audit(this.db, '2fa.enabled', id);
    return { codes };
  }

  async disable(id: number, password: string, code: string) {
    const user = await this.confirm(id, password);
    if (!(await this.useCode(user, code))) throw new BadRequestException('Wrong code');
    await this.db.user.update({ where: { id }, data: { totpEnabled: false, totpSecret: null, backupCodes: [] } });
    await audit(this.db, '2fa.disabled', id);
  }

  async export(id: number) {
    const account = await this.db.user.findUniqueOrThrow({
      where: { id },
      select: { email: true, role: true, createdAt: true, emailVerified: true },
    });
    const orders = await this.db.order.findMany({ where: { userId: id }, include: { lines: true } });
    const activity = await this.db.auditLog.findMany({
      where: { actorId: id },
      select: { action: true, createdAt: true },
      orderBy: { id: 'asc' },
    });
    return { account, orders, activity };
  }

  // Personal data is erased. The row stays, so order records remain complete.
  async remove(id: number, password: string) {
    const user = await this.confirm(id, password);
    const unusable = await hash(randomBytes(32).toString('hex'), 12);
    await this.db.$transaction(async (tx) => {
      await lockAdmins(tx);
      await tx.authToken.deleteMany({ where: { userId: id } });
      await tx.order.updateMany({
        where: { userId: id },
        data: { customerName: null, phone: null, address: null, note: null, paymentReference: null },
      });
      await tx.user.update({
        where: { id },
        data: {
          email: `deleted-${id}@deleted.invalid`,
          password: unusable,
          role: 'CUSTOMER',
          disabled: true,
          emailVerified: false,
          totpEnabled: false,
          totpSecret: null,
          backupCodes: [],
          tokenVersion: { increment: 1 },
        },
      });
      if (user.role === 'ADMIN') await requireAnAdmin(tx);
      await audit(tx, 'account.deleted', id);
    });
  }
}
