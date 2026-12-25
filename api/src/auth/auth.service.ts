import { ConflictException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { compare, hash } from 'bcryptjs';
import { PrismaService } from '../database/prisma.service';

// Compared against when the email is unknown, so both cases take the same time
const dummyHash = hash('not-a-real-password', 12);

@Injectable()
export class AuthService {
  private log = new Logger('Auth');

  constructor(private db: PrismaService, private jwt: JwtService) {}

  async register(email: string, password: string) {
    try {
      const user = await this.db.user.create({ data: { email: email.toLowerCase(), password: await hash(password, 12) } });
      this.log.log(`register user=${user.id}`);
    } catch (e: unknown) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('Email already registered');
      throw e;
    }
  }

  async login(email: string, password: string) {
    const user = await this.db.user.findUnique({ where: { email: email.toLowerCase() } });
    const ok = await compare(password, user?.password ?? (await dummyHash));
    if (!user || !ok) {
      this.log.warn(`login failed user=${user?.id ?? 'unknown'}`);
      throw new UnauthorizedException('Incorrect email or password');
    }
    this.log.log(`login user=${user.id}`);
    const token = await this.jwt.signAsync({ sub: user.id, v: user.tokenVersion });
    return { token, user: { email: user.email, role: user.role } };
  }

  async logout(id: number) {
    await this.db.user.update({ where: { id }, data: { tokenVersion: { increment: 1 } } });
    this.log.log(`logout user=${id}`);
  }

  users(page: number, limit: number) {
    return this.db.user.findMany({
      select: { id: true, email: true, role: true },
      orderBy: { id: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    });
  }
}
