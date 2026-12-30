import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export type Owner = { id: number; email: string; emailVerified: boolean };

export interface PersonalData {
  // Added to the file a person gets with "download my data"
  read(owner: Owner): Promise<Record<string, unknown>>;
  // Runs when the account is deleted. Throw to refuse: then nothing is deleted
  erase(tx: Prisma.TransactionClient, owner: Owner): Promise<unknown>;
}

// Where a feature says what the general parts must do for it. This way accounts and the
// daily cleanup never need to know which features a project has. Add to it in a constructor
@Injectable()
export class Features {
  readonly personalData: PersonalData[] = [];
  readonly dailyJobs: (() => Promise<unknown>)[] = [];
}
