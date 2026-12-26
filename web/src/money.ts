import { brand } from './brand';

export const money = (cents: number) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: brand.currency }).format(cents / 100);
