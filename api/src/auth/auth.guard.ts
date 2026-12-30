import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { trueOrFalse } from '../common/settings';
import { cookie, idleSeconds, maxSessionSeconds } from './session';
import { PrismaService } from '../database/prisma.service';

export type CurrentUser = { id: number; email: string; role: Role; twoFactor: boolean; needsTwoFactor: boolean };

export const Public = () => SetMetadata('public', true);
export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);

// The setting is older than the rule for staff, so its name says only admin
const staffNeed2fa = () => trueOrFalse('REQUIRE_ADMIN_2FA', process.env.NODE_ENV !== 'development');
staffNeed2fa(); // a wrong value stops the app at start

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private jwt: JwtService,
    private db: PrismaService,
    private reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride('public', targets)) return true;
    const req = context.switchToHttp().getRequest();
    let id: number;
    let v: number;
    let start: number;
    let iat: number;
    try {
      ({ sub: id, v, start, iat } = await this.jwt.verifyAsync(req.cookies.token, { algorithms: ['HS256'] }));
    } catch {
      throw new UnauthorizedException();
    }
    // Read the user from the database so a role change applies immediately
    const user = await this.db.user.findUnique({
      where: { id },
      select: { id: true, email: true, role: true, tokenVersion: true, disabled: true, totpEnabled: true },
    });
    if (!user || user.disabled || user.tokenVersion !== v) throw new UnauthorizedException();
    // Activity keeps the session alive, but never past one day after sign-in
    const now = Math.floor(Date.now() / 1000);
    const left = (start ?? iat) + maxSessionSeconds - now;
    if (left <= 0) throw new UnauthorizedException();
    if (now - iat > Math.min(300, idleSeconds / 2)) {
      const options = { expiresIn: Math.min(idleSeconds, left) };
      const token = await this.jwt.signAsync({ sub: id, v, start: start ?? iat }, options);
      context
        .switchToHttp()
        .getResponse()
        .cookie('token', token, { ...cookie, maxAge: left * 1000 });
    }

    // Admins and staff without two-factor login count as customers, except on /api/v1/auth where they turn it on
    const needsTwoFactor = staffNeed2fa() && user.role !== 'CUSTOMER' && !user.totpEnabled;
    const limited = needsTwoFactor && !req.path.startsWith('/api/v1/auth/');
    const role: Role = limited ? 'CUSTOMER' : user.role;
    const current: CurrentUser = { id: user.id, email: user.email, role, twoFactor: user.totpEnabled, needsTwoFactor };
    req.user = current;
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>('roles', targets);
    if (limited && roles && !roles.includes(role)) {
      throw new ForbiddenException({
        code: 'TWO_FACTOR_REQUIRED',
        message: 'Turn on two-factor login to use staff features',
      });
    }
    return !roles || roles.includes(role);
  }
}
