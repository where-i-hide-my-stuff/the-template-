import { BadRequestException, Injectable } from '@nestjs/common';
import { compare, hash } from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { audit } from '../common/audit';
import { PrismaService } from '../database/prisma.service';
import { matchStep, newSecret } from './totp';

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
    const step = user.totpSecret && code.length === 6 ? matchStep(user.totpSecret, code) : undefined;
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
    await this.db.user.update({ where: { id }, data: { totpSecret: secret } });
    return { secret };
  }

  async enable(id: number, code: string) {
    const user = await this.db.user.findUniqueOrThrow({ where: { id } });
    if (!(await this.useCode(user, code))) throw new BadRequestException('Wrong code');
    await this.db.user.update({ where: { id }, data: { totpEnabled: true } });
    await audit(this.db, '2fa.enabled', id);
  }

  async disable(id: number, password: string, code: string) {
    const user = await this.confirm(id, password);
    if (!(await this.useCode(user, code))) throw new BadRequestException('Wrong code');
    await this.db.user.update({ where: { id }, data: { totpEnabled: false, totpSecret: null } });
    await audit(this.db, '2fa.disabled', id);
  }

  async export(id: number) {
    const account = await this.db.user.findUniqueOrThrow({
      where: { id },
      select: { email: true, role: true, createdAt: true, emailVerified: true },
    });
    const orders = await this.db.order.findMany({ where: { userId: id }, include: { lines: true } });
    return { account, orders };
  }

  // Personal data is erased. The row stays, so order records remain complete.
  async remove(id: number, password: string) {
    const user = await this.confirm(id, password);
    const admins = await this.db.user.count({ where: { role: 'ADMIN', disabled: false, id: { not: id } } });
    if (user.role === 'ADMIN' && !admins) throw new BadRequestException('The last admin cannot be deleted');
    await this.db.$transaction([
      this.db.authToken.deleteMany({ where: { userId: id } }),
      this.db.user.update({
        where: { id },
        data: {
          email: `deleted-${id}@deleted.invalid`,
          password: await hash(randomBytes(32).toString('hex'), 12),
          role: 'CUSTOMER',
          disabled: true,
          emailVerified: false,
          totpEnabled: false,
          totpSecret: null,
          tokenVersion: { increment: 1 },
        },
      }),
    ]);
    await audit(this.db, 'account.deleted', id);
  }
}
