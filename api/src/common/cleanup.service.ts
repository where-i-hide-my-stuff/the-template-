import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { Features } from './features';
import { wholeNumber } from './settings';

const day = 86_400_000;

// Once a day: removes expired email links and old audit entries (0 days keeps them all), then runs each feature's own job
@Injectable()
export class CleanupService implements OnModuleInit, OnModuleDestroy {
  private log = new Logger('Cleanup');
  private keep = wholeNumber('AUDIT_KEEP_DAYS', 365);
  private timer?: NodeJS.Timeout;

  constructor(
    private db: PrismaService,
    private features: Features,
  ) {}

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
    if (this.keep > 0)
      await this.db.auditLog.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - this.keep * day) } } });
    for (const job of this.features.dailyJobs) await job();
  }
}
