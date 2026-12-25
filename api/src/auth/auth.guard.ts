import { CanActivate, ExecutionContext, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export type CurrentUser = { id: number; email: string; role: Role };

export const Public = () => SetMetadata('public', true);
export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);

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
    try {
      ({ sub: id, v } = await this.jwt.verifyAsync(req.cookies.token, { algorithms: ['HS256'] }));
    } catch {
      throw new UnauthorizedException();
    }
    // Read the user from the database so a role change applies immediately
    const user = await this.db.user.findUnique({
      where: { id },
      select: { id: true, email: true, role: true, tokenVersion: true, disabled: true },
    });
    if (!user || user.disabled || user.tokenVersion !== v) throw new UnauthorizedException();
    req.user = { id: user.id, email: user.email, role: user.role };
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>('roles', targets);
    return !roles || roles.includes(user.role);
  }
}
