import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AccountService } from './account.service';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { MailService } from '../mail/mail.service';

const secret = process.env.JWT_SECRET ?? '';
if (secret.length < 32 || secret.startsWith('change-me')) {
  throw new Error('Set JWT_SECRET in .env to a random string of 32+ characters');
}

@Module({
  imports: [JwtModule.register({ secret, signOptions: { expiresIn: '1d' } })],
  controllers: [AuthController],
  // The guard protects every route in the app, not only the ones in this folder
  providers: [AuthService, AccountService, MailService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}
