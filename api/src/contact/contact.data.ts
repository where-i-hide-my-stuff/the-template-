import { Injectable } from '@nestjs/common';
import { Features, type Owner } from '../common/features';
import { wholeNumber } from '../common/settings';
import { PrismaService } from '../database/prisma.service';

const from = ({ email }: Owner) => ({ email: { equals: email, mode: 'insensitive' as const } });

// Messages hold personal data: people can download and erase theirs, and old ones are deleted (0 days keeps them all)
@Injectable()
export class ContactData {
  constructor(db: PrismaService, features: Features) {
    const keepDays = wholeNumber('CONTACT_KEEP_DAYS', 365);
    features.personalData.push({
      // Only a confirmed address proves that the messages are theirs
      read: async (owner) => ({
        messages: owner.emailVerified ? await db.contactMessage.findMany({ where: from(owner) }) : [],
      }),
      erase: async (tx, owner) => {
        if (owner.emailVerified) await tx.contactMessage.deleteMany({ where: from(owner) });
      },
    });
    features.dailyJobs.push(async () => {
      const before = new Date(Date.now() - keepDays * 86_400_000);
      if (keepDays) await db.contactMessage.deleteMany({ where: { createdAt: { lt: before } } });
    });
  }
}
