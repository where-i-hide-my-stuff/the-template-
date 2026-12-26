import type { CookieOptions } from 'express';
import { wholeNumber } from '../common/settings';

export const cookie: CookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV !== 'development',
};
export const maxSessionSeconds = 86_400;
// Signed out after this long without activity
export const idleSeconds = wholeNumber('IDLE_MINUTES', 30, 1) * 60;
