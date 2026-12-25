import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { IsByteLength, IsEmail, IsString, MinLength } from 'class-validator';
import type { CookieOptions, Request, Response } from 'express';
import { Public } from './auth.guard';
import { AuthService } from './auth.service';

class Credentials {
  @IsEmail()
  email: string;

  @MinLength(8)
  @IsByteLength(0, 72) // bcrypt ignores anything after 72 bytes
  password: string;
}

class PasswordChange {
  @IsString()
  @IsByteLength(0, 72)
  currentPassword: string;

  @MinLength(8)
  @IsByteLength(0, 72)
  newPassword: string;
}

const cookie: CookieOptions = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV !== 'development' };

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Public()
  @Post('register')
  @UseGuards(ThrottlerGuard)
  async register(@Body() { email, password }: Credentials) {
    await this.auth.register(email, password);
    return { ok: true };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(@Body() { email, password }: Credentials, @Res({ passthrough: true }) res: Response) {
    const { token, user } = await this.auth.login(email, password);
    res.cookie('token', token, { ...cookie, maxAge: 86_400_000 });
    return user;
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: Request & { user: { id: number } }, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.user.id);
    res.clearCookie('token', cookie);
    return { ok: true };
  }

  @Get('me')
  me(@Req() req: Request & { user: unknown }) {
    return req.user;
  }

  @Post('password')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async password(
    @Req() req: Request & { user: { id: number } },
    @Body() { currentPassword, newPassword }: PasswordChange,
    @Res({ passthrough: true }) res: Response,
  ) {
    // Other devices are signed out; this one gets a fresh cookie
    const token = await this.auth.changePassword(req.user.id, currentPassword, newPassword);
    res.cookie('token', token, { ...cookie, maxAge: 86_400_000 });
    return { ok: true };
  }
}
