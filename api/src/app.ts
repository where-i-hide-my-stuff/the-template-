import 'reflect-metadata';
import { Controller, Get, Module, ValidationPipe } from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ThrottlerModule } from '@nestjs/throttler';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthGuard, Public } from './auth.guard';
import { ItemsController } from './items';
import { PrismaService } from './prisma.service';

const secret = process.env.JWT_SECRET ?? '';
if (secret.length < 32 || secret.startsWith('change-me')) {
  throw new Error('Set JWT_SECRET in .env to a random string of 32+ characters');
}
const origin = process.env.APP_ORIGIN ?? 'http://localhost:5173';

@Public()
@Controller('health')
class HealthController {
  constructor(private db: PrismaService) {}

  @Get()
  async health() {
    await this.db.$queryRaw`SELECT 1`;
    return { ok: true };
  }
}

@Module({
  imports: [
    JwtModule.register({ secret, signOptions: { expiresIn: '1d' } }),
    ThrottlerModule.forRoot([{ limit: 10, ttl: 60_000 }]),
  ],
  controllers: [AuthController, HealthController, ItemsController],
  providers: [PrismaService, AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
})
class AppModule {}

export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix('api');
  app.use(helmet());
  // CSRF defense: changes must be JSON and, when a browser sends Origin, come from our site
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const from = req.headers.origin;
    const json = req.headers['content-type']?.startsWith('application/json');
    if (!json || (from && from !== origin)) return res.status(403).json({ statusCode: 403, message: 'Forbidden' });
    next();
  });
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableShutdownHooks();
  return app;
}
