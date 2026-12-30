import { hash } from 'bcryptjs';
import { isEasyPassword } from './auth/easy-password';
import { PrismaService } from './database/prisma.service';

async function seed() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) in .env');
  }
  if (isEasyPassword(ADMIN_PASSWORD)) throw new Error('ADMIN_PASSWORD is easy to guess. Choose another one');
  const db = new PrismaService();
  const email = ADMIN_EMAIL.toLowerCase();
  await db.user.upsert({
    where: { email },
    update: {},
    create: { email, password: await hash(ADMIN_PASSWORD, 12), role: 'ADMIN', emailVerified: true },
  });
  await db.$disconnect();
}
seed().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
