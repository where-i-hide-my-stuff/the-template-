import { ApiProperty } from '@nestjs/swagger';
import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsByteLength, IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import type { CookieOptions, Request, Response } from 'express';
import { Public } from './auth.guard';
import { AuthService } from './auth.service';

class Credentials {
  @IsEmail()
  @ApiProperty()
  email: string;

  @MinLength(8)
  @IsByteLength(0, 72) // bcrypt ignores anything after 72 bytes
  @ApiProperty()
  password: string;
}

class PasswordChange {
  @IsString()
  @IsByteLength(0, 72)
  @ApiProperty()
  currentPassword: string;

  @MinLength(8)
  @IsByteLength(0, 72)
  @ApiProperty()
  newPassword: string;
}

class EmailOnly {
  @IsEmail()
  @ApiProperty()
  email: string;
}

class Verify {
  @IsString()
  @MaxLength(100)
  @ApiProperty()
  token: string;

  @IsString()
  @IsByteLength(0, 72)
  @ApiProperty()
  password: string;
}

class Reset {
  @IsString()
  @MaxLength(100)
  @ApiProperty()
  token: string;

  @MinLength(8)
  @IsByteLength(0, 72)
  @ApiProperty()
  newPassword: string;
}

const perMinute = (limit: number) => Throttle({ default: { limit, ttl: 60_000 } });

const cookie: CookieOptions = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV !== 'development' };

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Public()
  @Post('register')
  @perMinute(10)
  async register(@Body() { email, password }: Credentials) {
    await this.auth.register(email, password);
    return { ok: true };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @perMinute(5)
  async login(@Body() { email, password }: Credentials, @Res({ passthrough: true }) res: Response) {
    const { token, user } = await this.auth.login(email, password);
    res.cookie('token', token, { ...cookie, maxAge: 86_400_000 });
    return user;
  }

  @Public()
  @Post('verify')
  @HttpCode(200)
  @perMinute(5)
  async verify(@Body() { token, password }: Verify) {
    await this.auth.verifyEmail(token, password);
    return { ok: true };
  }

  @Public()
  @Post('forgot')
  @HttpCode(200)
  @perMinute(3)
  async forgot(@Body() { email }: EmailOnly) {
    await this.auth.forgotPassword(email);
    return { ok: true };
  }

  @Public()
  @Post('reset')
  @HttpCode(200)
  @perMinute(5)
  async reset(@Body() { token, newPassword }: Reset) {
    await this.auth.resetPassword(token, newPassword);
    return { ok: true };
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
  @perMinute(5)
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
