import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsByteLength, IsEmail, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import type { Request, Response } from 'express';
import { AccountService } from './account.service';
import { cookie } from './session';
import { Public } from './auth.guard';
import { AuthService } from './auth.service';
import { NotEasy } from './easy-password';

// Backup codes have 20 characters, or 10 when an earlier version gave them out
const codeFormat = /^(\d{6}|[a-f0-9]{10}|[a-f0-9]{20})$/;

// bcrypt ignores anything after 72 bytes
const NotTooLong = () => IsByteLength(0, 72, { message: 'The password is too long' });

class Credentials {
  @IsEmail()
  @ApiProperty()
  email: string;

  @MinLength(8)
  @NotTooLong()
  @ApiProperty()
  password: string;

  @ValidateIf((_, value) => value)
  @Matches(codeFormat, { message: 'Enter a 6-digit code or a backup code' })
  @ApiPropertyOptional()
  code?: string;
}

// Only for new passwords: people who already have an easy one can still sign in and change it
class Registration extends Credentials {
  @NotEasy()
  declare password: string;
}

class PasswordOnly {
  @IsString()
  @NotTooLong()
  @ApiProperty()
  password: string;
}

class CodeOnly {
  @Matches(codeFormat, { message: 'Enter a 6-digit code or a backup code' })
  @ApiProperty()
  code: string;
}

class PasswordAndCode extends PasswordOnly {
  @Matches(codeFormat, { message: 'Enter a 6-digit code or a backup code' })
  @ApiProperty()
  code: string;
}

type SignedIn = Request & { user: { id: number } };

class PasswordChange {
  @IsString()
  @NotTooLong()
  @ApiProperty()
  currentPassword: string;

  @MinLength(8)
  @NotTooLong()
  @NotEasy()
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
  @NotTooLong()
  @ApiProperty()
  password: string;
}

class Reset {
  @IsString()
  @MaxLength(100)
  @ApiProperty()
  token: string;

  @MinLength(8)
  @NotTooLong()
  @NotEasy()
  @ApiProperty()
  newPassword: string;
}

class EmailChange extends PasswordOnly {
  @IsEmail()
  @ApiProperty()
  newEmail: string;
}

const perMinute = (limit: number) => Throttle({ default: { limit, ttl: 60_000 } });

@Controller('auth')
export class AuthController {
  constructor(
    private auth: AuthService,
    private account: AccountService,
  ) {}

  @Public()
  @Post('register')
  @perMinute(10)
  register(@Body() { email, password }: Registration) {
    return this.auth.register(email, password);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @perMinute(5)
  async login(
    @Body() { email, password, code }: Credentials,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token, device, user } = await this.auth.login(email, password, code, req.cookies.device);
    res.cookie('token', token, { ...cookie, maxAge: 86_400_000 });
    res.cookie('device', device, { ...cookie, maxAge: 90 * 86_400_000 });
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
  forgot(@Body() { email }: EmailOnly) {
    this.auth.forgotPassword(email);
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

  @Post('email')
  @HttpCode(200)
  @perMinute(3)
  async changeEmail(@Req() req: SignedIn, @Body() { password, newEmail }: EmailChange) {
    await this.auth.requestEmailChange(req.user.id, password, newEmail);
    return { ok: true };
  }

  @Public()
  @Post('email/confirm')
  @HttpCode(200)
  @perMinute(5)
  async confirmEmail(@Body() { token, password }: Verify) {
    await this.auth.confirmEmailChange(token, password);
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

  @Post('2fa/setup')
  @HttpCode(200)
  @perMinute(5)
  setup(@Req() req: SignedIn, @Body() { password }: PasswordOnly) {
    return this.account.setup(req.user.id, password);
  }

  @Post('2fa/enable')
  @HttpCode(200)
  @perMinute(5)
  async enable(@Req() req: SignedIn, @Body() { code }: CodeOnly) {
    return this.account.enable(req.user.id, code);
  }

  @Post('2fa/disable')
  @HttpCode(200)
  @perMinute(5)
  async disable(@Req() req: SignedIn, @Body() { password, code }: PasswordAndCode) {
    await this.account.disable(req.user.id, password, code);
    return { ok: true };
  }

  @Get('export')
  @perMinute(5)
  exportData(@Req() req: SignedIn) {
    return this.account.export(req.user.id);
  }

  @Post('delete')
  @HttpCode(200)
  @perMinute(5)
  async remove(@Req() req: SignedIn, @Body() { password }: PasswordOnly, @Res({ passthrough: true }) res: Response) {
    await this.account.remove(req.user.id, password);
    res.clearCookie('token', cookie);
    return { ok: true };
  }
}
