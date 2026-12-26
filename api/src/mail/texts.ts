import type { NextFunction, Request, Response } from 'express';
import { AsyncLocalStorage } from 'node:async_hooks';

// Remembers the visitor's language while their request is handled
const language = new AsyncLocalStorage<string>();

export function useRequestLanguage(req: Request, _: Response, next: NextFunction) {
  language.run(req.headers['accept-language']?.startsWith('ar') ? 'ar' : 'en', next);
}

// Made once, so a wrong CURRENCY stops the app at start and not at the first order
const price = new Intl.NumberFormat('en', { style: 'currency', currency: process.env.CURRENCY || 'USD' });
export const money = (cents: number) => price.format(cents / 100);

type Mail = [subject: string, text: string];

const en = {
  verify: (link: string): Mail => [
    'Confirm your email',
    `Open this link to activate your account (works for 24 hours):\n${link}`,
  ],
  reset: (link: string): Mail => ['Reset your password', `Set a new password (the link works for 1 hour):\n${link}`],
  haveAccount: (): Mail => ['You already have an account', 'Sign in, or use "Forgot password" if you need to.'],
  addressTaken: (): Mail => ['You already have an account', 'Someone tried to use this address for another account.'],
  newEmail: (link: string): Mail => [
    'Confirm your new email',
    `Open this link to finish the change (works for 1 hour):\n${link}`,
  ],
  emailChanging: (): Mail => [
    'Your email is being changed',
    'Someone asked to move your account to another address. If it was not you, change your password now.',
  ],
  orderReceived: (id: number, total: string): Mail => [
    `We received your order #${id}`,
    `Thank you. Your order #${id} is ${total}. We will contact you about delivery.`,
  ],
  newOrder: (id: number, total: string, site: string): Mail => [
    `New order #${id}`,
    `A new order for ${total} is waiting.\n${site}`,
  ],
  contact: (name: string, email: string, message: string): Mail => [
    'New contact message',
    `From: ${name} <${email}>\n\n${message}`,
  ],
};

const ar: typeof en = {
  verify: (link) => ['أكّد بريدك الإلكتروني', `افتح هذا الرابط لتفعيل حسابك (صالح لمدة 24 ساعة):\n${link}`],
  reset: (link) => ['إعادة تعيين كلمة المرور', `اختر كلمة مرور جديدة (الرابط صالح لمدة ساعة):\n${link}`],
  haveAccount: () => ['لديك حساب بالفعل', 'سجّل الدخول، أو استخدم «نسيت كلمة المرور» عند الحاجة.'],
  addressTaken: () => ['لديك حساب بالفعل', 'حاول شخص ما استخدام هذا العنوان لحساب آخر.'],
  newEmail: (link) => ['أكّد بريدك الجديد', `افتح هذا الرابط لإتمام التغيير (صالح لمدة ساعة):\n${link}`],
  emailChanging: () => [
    'يجري تغيير بريدك الإلكتروني',
    'طلب شخص ما نقل حسابك إلى عنوان آخر. إن لم تكن أنت، غيّر كلمة المرور الآن.',
  ],
  orderReceived: (id, total) => [
    `استلمنا طلبك رقم ${id}`,
    `شكرًا لك. قيمة طلبك رقم ${id} هي ${total}. سنتواصل معك بخصوص التوصيل.`,
  ],
  newOrder: (id, total, site) => [`طلب جديد رقم ${id}`, `هناك طلب جديد بقيمة ${total}.\n${site}`],
  contact: (name, email, message) => ['رسالة جديدة من الموقع', `من: ${name} <${email}>\n\n${message}`],
};

export const texts = (chosen: string | undefined = language.getStore()) => (chosen === 'ar' ? ar : en);
