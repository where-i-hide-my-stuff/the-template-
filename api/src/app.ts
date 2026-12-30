import 'reflect-metadata';
import { Controller, Get, Module, ValidationPipe } from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SkipThrottle, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { json as jsonBody } from 'express';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { join } from 'node:path';
import { Public } from './auth/auth.guard';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { PrismaService } from './database/prisma.service';
import { ContactModule } from './contact/contact.module';
import { MailModule } from './mail/mail.module';
import { useRequestLanguage } from './mail/texts';
import { CommonModule } from './common/common.module';
import { ErrorFilter } from './common/error.filter';
import { requestLog } from './common/request-log';
import { wholeNumber } from './common/settings';
import { serveWebsite } from './common/website';
import { ShopModule } from './shop/shop.module'; // shop-only
import { UsersModule } from './users/users.module';

const development = process.env.NODE_ENV === 'development';
if (!development && !process.env.TOTP_KEY) {
  console.warn('Set TOTP_KEY. Without it, changing JWT_SECRET later breaks two-factor login for everyone.');
}
const origin = process.env.APP_ORIGIN || (development ? 'http://localhost:5173' : '');
if (!origin) throw new Error('Set APP_ORIGIN to the public address of your site, e.g. https://example.com');

@Public()
@SkipThrottle()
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
    // Every route: this many requests per minute per IP. Sensitive routes set lower limits
    ThrottlerModule.forRoot([{ limit: wholeNumber('RATE_LIMIT', 100, 1), ttl: 60_000 }]),
    DatabaseModule,
    CommonModule,
    MailModule,
    AuthModule,
    UsersModule,
    // Add new feature modules here
    ContactModule,
    ShopModule, // shop-only
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
class AppModule {}

export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  // Behind a proxy, set TRUST_PROXY to the number of proxies so rate limits see the real client IP
  app.set('trust proxy', wholeNumber('TRUST_PROXY', 0));
  app.setGlobalPrefix('api/v1');
  app.use(requestLog);
  app.use(helmet());
  // Answers can hold personal data, so nothing on the way keeps a copy. A route can set its own rule
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  // CSRF defense: changes must be JSON and, when a browser sends Origin, come from our site
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const from = req.headers.origin;
    const json = req.headers['content-type']?.startsWith('application/json');
    if (!json || (from && from !== origin))
      return res.status(403).json({ statusCode: 403, code: 'FORBIDDEN', message: 'Forbidden' });
    next();
  });
  app.use(cookieParser());
  // Request bodies are small, except picture uploads
  app.use('/api/v1/items/:id/image', jsonBody({ limit: '3mb' })); // shop-only
  app.use(jsonBody());
  app.use(useRequestLanguage);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new ErrorFilter());
  if (!development) serveWebsite(app, join(__dirname, '../../web/dist'));
  // The API documentation is for developers, so it is off in production
  if (development) serveDocs(app);
  app.enableShutdownHooks();
  return app;
}

function serveDocs(app: NestExpressApplication) {
  const info = new DocumentBuilder()
    .setTitle('API')
    .setDescription('Sign in with POST /api/v1/auth/login first; the browser then keeps you signed in.')
    .build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, info), {
    // Every change must be sent as JSON (CSRF protection), even without a body
    swaggerOptions: {
      requestInterceptor: (request: { headers: Record<string, string> }) => {
        request.headers['Content-Type'] = 'application/json';
        return request;
      },
    },
  });
}
