import type { CookieOptions } from 'express';

export const cookie: CookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV !== 'development',
};
export const maxSessionSeconds = 86_400;
// Signed out after this long without activity
export const idleSeconds = Number(process.env.IDLE_MINUTES ?? 30) * 60;
