export const orderTotal = (lines: { priceCents: number; quantity: number }[]) =>
  lines.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);
