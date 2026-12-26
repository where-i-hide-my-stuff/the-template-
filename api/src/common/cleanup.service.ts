import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

const day = 86_400_000;

// Once a day: removes expired email links, and old audit entries and contact messages (0 days keeps them all)
@Injectable()
export class CleanupService implements OnModuleInit, OnModuleDestroy {
  private log = new Logger('Cleanup');
  private timer?: NodeJS.Timeout;

  constructor(private db: PrismaService) {}

  onModuleInit() {
    const run = () => this.run().catch((error: Error) => this.log.error(error.message));
    this.timer = setInterval(run, day).unref();
    void run();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async run() {
    await this.db.authToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    const keep = Number(process.env.AUDIT_KEEP_DAYS ?? 365);
    if (keep > 0)
      await this.db.auditLog.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - keep * day) } } });
    const messages = Number(process.env.CONTACT_KEEP_DAYS ?? 365);
    if (messages > 0) {
      await this.db.contactMessage.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - messages * day) } } });
    }
  }
}
