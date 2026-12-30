import { inLanguage, type Mail } from '../mail/texts';

const en = {
  orderReceived: (id: number, total: string): Mail => [
    `We received your order #${id}`,
    `Thank you. Your order #${id} is ${total}. We will contact you about delivery.`,
  ],
  newOrder: (id: number, total: string, site: string): Mail => [
    `New order #${id}`,
    `A new order for ${total} is waiting.\n${site}`,
  ],
};

const ar: typeof en = {
  orderReceived: (id, total) => [
    `استلمنا طلبك رقم ${id}`,
    `شكرًا لك. قيمة طلبك رقم ${id} هي ${total}. سنتواصل معك بخصوص التوصيل.`,
  ],
  newOrder: (id, total, site) => [`طلب جديد رقم ${id}`, `هناك طلب جديد بقيمة ${total}.\n${site}`],
};

export const texts = (chosen?: string) => inLanguage(en, ar, chosen);
