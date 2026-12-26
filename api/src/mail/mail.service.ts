import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { Email } from '@prisma/client';
import { createTransport } from 'nodemailer';
import { required, trueOrFalse } from '../common/settings';
import { open, seal } from '../auth/secret-box';
import { PrismaService } from '../database/prisma.service';

// Waits after each failed try. After the last one the email is dropped
const retryDelays = [10_000, 60_000, 300_000, 1_800_000, 7_200_000];
// Longer than the longest email link works
const maxAge = 86_400_000;
// How long one sender keeps an email to itself. If it stops halfway, another try follows
const lease = 600_000;

// Works with any email service that offers SMTP.
// Emails are saved in the database until sent. A crash while sending can send one twice.
@Injectable()
export class MailService implements OnModuleInit, OnModuleDestroy {
  private log = new Logger('Mail');
  private transport = process.env.SMTP_URL ? createTransport(process.env.SMTP_URL) : null;
  private timer?: NodeJS.Timeout;
  readonly siteUrl = process.env.APP_ORIGIN || 'http://localhost:5173';
  readonly verificationRequired = trueOrFalse('REQUIRE_EMAIL_VERIFICATION', true);

  constructor(private db: PrismaService) {
    // Otherwise people could register, but would never get the link they need to sign in
    if (process.env.NODE_ENV !== 'development' && this.verificationRequired) {
      const hint = 'or set REQUIRE_EMAIL_VERIFICATION=false';
      required('SMTP_URL', hint);
      required('MAIL_FROM', hint);
    }
  }

  onModuleInit() {
    if (!this.transport) return;
    this.timer = setInterval(() => void this.processDue().catch((e: Error) => this.log.error(e.message)), 10_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  // Not awaited by callers: the response time must not reveal whether an email was sent
  send(to: string, subject: string, text: string) {
    if (this.transport) {
      void this.queue(to, subject, text).catch((e: Error) => this.log.error(`"${subject}": ${e.message}`));
    } else if (process.env.NODE_ENV === 'development') {
      this.log.log(`To: ${to}\nSubject: ${subject}\n${text}`);
    } else {
      this.log.error(`"${subject}" was not sent: set SMTP_URL and MAIL_FROM`);
    }
  }

  async queue(to: string, subject: string, text: string) {
    // Encrypted, because the text can hold a password reset link
    await this.db.email.create({ data: { to, subject, text: seal(text) } });
    await this.processDue();
  }

  async processDue() {
    const due = await this.db.email.findMany({
      where: { nextTryAt: { lte: new Date() } },
      orderBy: { nextTryAt: 'asc' },
      take: 20,
    });
    for (const email of due) await this.deliver(email);
  }

  private async deliver({ id, to, subject, text, attempts, nextTryAt, createdAt }: Email) {
    // Take it first, so two senders never send the same email at the same moment
    const { count } = await this.db.email.updateMany({
      where: { id, nextTryAt },
      data: { nextTryAt: new Date(Date.now() + lease) },
    });
    if (!count) return;
    if (Date.now() - createdAt.getTime() > maxAge) return this.drop(id, subject, 'too old');
    try {
      await this.transport!.sendMail({ from: process.env.MAIL_FROM, to, subject, text: open(text) });
    } catch (error) {
      const wait = retryDelays[attempts];
      if (wait === undefined) return this.drop(id, subject, (error as Error).message);
      await this.db.email.updateMany({
        where: { id },
        data: { attempts: attempts + 1, nextTryAt: new Date(Date.now() + wait) },
      });
      return;
    }
    await this.db.email.deleteMany({ where: { id } });
  }

  private async drop(id: number, subject: string, reason: string) {
    this.log.error(`could not send "${subject}": ${reason}`);
    await this.db.email.deleteMany({ where: { id } });
  }
}
