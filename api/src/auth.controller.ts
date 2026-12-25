import { Body, Controller, Get, HttpCode, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import { IsEmail, IsInt, Max, MaxLength, Min, MinLength } from 'class-validator';
import type { CookieOptions, Request, Response } from 'express';
import { AuthGuard, Roles } from './auth.guard';
import { AuthService } from './auth.service';

class Credentials {
  @IsEmail()
  email: string;

  @MinLength(8)
  @MaxLength(72)
  password: string;
}

const cookie: CookieOptions = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV !== 'development' };

class Page {
  @Type(() => Number) @IsInt() @Min(1) @Max(100000)
  page: number = 1;

  @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit: number = 20;
}

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Post('register')
  @UseGuards(ThrottlerGuard)
  async register(@Body() { email, password }: Credentials) {
    await this.auth.register(email, password);
    return { ok: true };
  }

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
  @UseGuards(AuthGuard)
  async logout(@Req() req: Request & { user: { id: number } }, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.user.id);
    res.clearCookie('token', cookie);
    return { ok: true };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@Req() req: Request & { user: unknown }) {
    return req.user;
  }

  @Get('users')
  @UseGuards(AuthGuard)
  @Roles('ADMIN')
  users(@Query() { page, limit }: Page) {
    return this.auth.users(page, limit);
  }
}
