import { BadRequestException, ForbiddenException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, TokenType } from '@prisma/client';
import { compare, hash } from 'bcryptjs';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { audit } from '../common/audit';
import { AccountService } from './account.service';
import { idleSeconds } from './session';
import { MailService } from '../mail/mail.service';
import { texts } from '../mail/texts';
import { PrismaService } from '../database/prisma.service';

// Compared against when the email is unknown, so both cases take the same time
const dummyHash = hash('not-a-real-password', 12);
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const badLink = () => new BadRequestException({ code: 'BAD_LINK', message: 'This link is invalid or has expired' });

@Injectable()
export class AuthService {
  private log = new Logger('Auth');

  constructor(
    private db: PrismaService,
    private jwt: JwtService,
    private mail: MailService,
    private account: AccountService,
  ) {}

  // Answers the same whether or not the email is taken, so nobody can find out who has an account
  async register(email: string, password: string) {
    const address = email.toLowerCase();
    this.refuseReserved(address);
    const passwordHash = await hash(password, 12);
    try {
      const user = await this.db.user.create({ data: { email: address, password: passwordHash } });
      this.log.log(`register user=${user.id}`);
      if (this.mail.verificationRequired) await this.sendVerification(user);
    } catch (e: unknown) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
      const user = await this.db.user.findUniqueOrThrow({ where: { email: address } });
      if (!user.emailVerified && this.mail.verificationRequired) await this.sendVerification(user);
      else this.mail.send(address, ...texts().haveAccount());
    }
    // The same answer for a new and a taken address
    return { ok: true, confirmEmail: this.mail.verificationRequired };
  }

  // The password is asked again, so a link cannot activate an account that someone else created
  async verifyEmail(token: string, password: string) {
    const tokenHash = sha256(token);
    const found = await this.db.authToken.findFirst({
      where: { tokenHash, type: 'VERIFY_EMAIL', expiresAt: { gt: new Date() } },
      include: { user: true },
    });
    if (!found) throw badLink();
    if (!(await compare(password, found.user.password))) {
      throw new BadRequestException({
        code: 'WRONG_PASSWORD',
        message: 'Wrong password. Use "Forgot password" to set a new one.',
      });
    }
    await this.db.$transaction([
      this.db.user.update({ where: { id: found.userId }, data: { emailVerified: true } }),
      this.db.authToken.deleteMany({ where: { userId: found.userId, type: 'VERIFY_EMAIL' } }),
    ]);
    this.log.log(`email verified user=${found.userId}`);
  }

  // Not awaited: the response time must not reveal whether the account exists
  forgotPassword(email: string) {
    void this.sendReset(email).catch((e: Error) => this.log.error(`forgot password: ${e.message}`));
  }

  private async sendReset(email: string) {
    const user = await this.db.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user || user.disabled) return;
    const link = await this.createLink(user.id, 'RESET_PASSWORD', 'reset', 1);
    this.mail.send(user.email, ...texts().reset(link));
  }

  async resetPassword(token: string, newPassword: string) {
    const password = await hash(newPassword, 12);
    const tokenHash = sha256(token);
    const id = await this.db.$transaction(async (tx) => {
      const found = await tx.authToken.findFirst({
        where: { tokenHash, type: 'RESET_PASSWORD', expiresAt: { gt: new Date() } },
      });
      if (!found) throw badLink();
      // Deleting first makes the link work only once, even if used twice at the same moment
      const { count } = await tx.authToken.deleteMany({ where: { id: found.id } });
      if (!count) throw badLink();
      // Reading the email also proves the address is theirs
      await tx.user.update({
        where: { id: found.userId },
        data: { password, emailVerified: true, failedLogins: 0, lockedUntil: null, tokenVersion: { increment: 1 } },
      });
      await tx.authToken.deleteMany({ where: { userId: found.userId } });
      return found.userId;
    });
    await audit(this.db, 'password.reset', id);
    this.log.log(`password reset user=${id}`);
  }

  // Addresses of erased accounts must stay free
  private refuseReserved(email: string) {
    if (email.endsWith('@deleted.invalid'))
      throw new BadRequestException({ code: 'EMAIL_NOT_ALLOWED', message: 'This email cannot be used' });
  }

  // Nothing changes until the link sent to the new address is confirmed
  async requestEmailChange(id: number, password: string, newEmail: string) {
    const address = newEmail.toLowerCase();
    this.refuseReserved(address);
    const user = await this.db.user.findUniqueOrThrow({ where: { id } });
    if (!(await compare(password, user.password)))
      throw new BadRequestException({ code: 'WRONG_PASSWORD', message: 'Password is incorrect' });
    // Same answer when the address is taken, so nobody can find out who has an account
    if (await this.db.user.findUnique({ where: { email: address } })) {
      this.mail.send(address, ...texts().addressTaken());
      return;
    }
    const link = await this.createLink(id, 'CHANGE_EMAIL', 'email', 1, address);
    this.mail.send(address, ...texts().newEmail(link));
    this.mail.send(user.email, ...texts().emailChanging());
  }

  async confirmEmailChange(token: string, password: string) {
    const found = await this.db.authToken.findFirst({
      where: { tokenHash: sha256(token), type: 'CHANGE_EMAIL', expiresAt: { gt: new Date() } },
      include: { user: true },
    });
    if (!found?.newEmail || found.user.disabled) throw badLink();
    if (!(await compare(password, found.user.password)))
      throw new BadRequestException({ code: 'WRONG_PASSWORD', message: 'Password is incorrect' });
    const email = found.newEmail;
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.authToken.deleteMany({ where: { id: found.id } });
      if (!count) throw badLink();
      // Sign out everywhere: the sign-in name has changed
      await tx.user.update({
        where: { id: found.userId },
        data: { email, emailVerified: true, tokenVersion: { increment: 1 } },
      });
      await tx.authToken.deleteMany({ where: { userId: found.userId } });
      await audit(tx, 'email.changed', found.userId);
    });
  }

  private async sendVerification(user: { id: number; email: string }) {
    const link = await this.createLink(user.id, 'VERIFY_EMAIL', 'verify', 24);
    this.mail.send(user.email, ...texts().verify(link));
  }

  private async createLink(userId: number, type: TokenType, name: string, hours: number, newEmail?: string) {
    const token = randomBytes(32).toString('base64url');
    // Only the newest link of each kind works
    await this.db.$transaction([
      this.db.authToken.deleteMany({ where: { userId, type } }),
      this.db.authToken.create({
        data: { userId, type, newEmail, tokenHash: sha256(token), expiresAt: new Date(Date.now() + hours * 3_600_000) },
      }),
    ]);
    // After # the token stays in the browser and out of server logs
    return `${this.mail.siteUrl}/#${name}=${token}`;
  }

  // Marks a browser that has signed in before. Changing the password cancels the mark
  private deviceMark(user: { id: number; password: string }) {
    const key = process.env.JWT_SECRET ?? '';
    return createHmac('sha256', key).update(`device:${user.id}:${user.password}`).digest('hex');
  }

  async login(email: string, password: string, code?: string, device?: unknown) {
    const user = await this.db.user.findUnique({ where: { email: email.toLowerCase() } });
    const ok = await compare(password, user?.password ?? (await dummyHash));
    // A paused account gets the same answer as a wrong password, even with the right one
    // The pause stops strangers, so someone guessing cannot shut the owner out of their own browser
    const mark = user ? Buffer.from(this.deviceMark(user)) : undefined;
    // A cookie starting with "j:" arrives as an object. Only text is safe to give to Buffer.from
    const sent = Buffer.from(typeof device === 'string' ? device : '');
    const known = !!mark && sent.length === mark.length && timingSafeEqual(sent, mark);
    const paused = !known && !!user?.lockedUntil && user.lockedUntil > new Date();
    if (!user || !ok || user.disabled || paused) {
      if (user && !ok && !paused) await this.failed(user.id);
      if (user) await audit(this.db, 'login.failed', user.id);
      this.log.warn(`login failed user=${user?.id ?? 'unknown'}`);
      throw new UnauthorizedException({ code: 'WRONG_LOGIN', message: 'Incorrect email or password' });
    }
    if (!user.emailVerified && this.mail.verificationRequired) {
      await this.sendVerification(user);
      throw new ForbiddenException({
        code: 'EMAIL_NOT_CONFIRMED',
        message: 'Confirm your email first. We sent you a new link.',
      });
    }
    if (user.totpEnabled && !(await this.account.useCode(user, code))) {
      if (code) {
        await this.failed(user.id);
        await audit(this.db, 'login.failed', user.id);
      }
      throw new UnauthorizedException({
        code: 'CODE_NEEDED',
        message: 'Enter a new 6-digit code from your authenticator app',
      });
    }
    await this.db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
    await audit(this.db, 'login', user.id);
    this.log.log(`login user=${user.id}`);
    const token = await this.sign(user.id, user.tokenVersion);
    return { token, device: this.deviceMark(user), user: { email: user.email, role: user.role } };
  }

  private sign(sub: number, v: number) {
    return this.jwt.signAsync({ sub, v, start: Math.floor(Date.now() / 1000) }, { expiresIn: idleSeconds });
  }

  // From the 5th wrong try the account pauses: 30 seconds, doubling, at most 5 minutes
  private async failed(id: number) {
    const { failedLogins } = await this.db.user.update({ where: { id }, data: { failedLogins: { increment: 1 } } });
    if (failedLogins < 5) return;
    const seconds = Math.min(30 * 2 ** (failedLogins - 5), 300);
    await this.db.user.update({ where: { id }, data: { lockedUntil: new Date(Date.now() + seconds * 1000) } });
  }

  async logout(id: number) {
    await this.db.user.update({ where: { id }, data: { tokenVersion: { increment: 1 } } });
    this.log.log(`logout user=${id}`);
  }

  async changePassword(id: number, currentPassword: string, newPassword: string) {
    const user = await this.db.user.findUniqueOrThrow({ where: { id } });
    // 400, not 401: the person is signed in, only the typed password is wrong
    if (!(await compare(currentPassword, user.password)))
      throw new BadRequestException({ code: 'WRONG_PASSWORD', message: 'Current password is incorrect' });
    const updated = await this.db.user.update({
      where: { id },
      data: { password: await hash(newPassword, 12), tokenVersion: { increment: 1 } },
    });
    await this.db.authToken.deleteMany({ where: { userId: id } });
    await audit(this.db, 'password.changed', id);
    this.log.log(`password changed user=${id}`);
    return this.sign(id, updated.tokenVersion);
  }
}
