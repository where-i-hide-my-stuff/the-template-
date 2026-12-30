import { currency } from '../brand';

export const money = (cents: number) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(cents / 100);
