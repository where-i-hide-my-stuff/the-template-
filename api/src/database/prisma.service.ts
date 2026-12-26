import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { required, wholeNumber } from '../common/settings';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    // A slow or stuck query is stopped instead of freezing the app
    const timeout = wholeNumber('DB_TIMEOUT_MS', 10_000, 1);
    super({
      adapter: new PrismaPg({
        connectionString: required('DATABASE_URL'),
        connectionTimeoutMillis: 5_000,
        statement_timeout: timeout,
        query_timeout: timeout + 1_000,
        idle_in_transaction_session_timeout: timeout,
      }),
    });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
