// Money is stored as whole cents in 64-bit columns, so large currencies fit.
// Values stay far below the point where JavaScript numbers lose precision.
export const maxPriceCents = 1_000_000_000_000;

// JSON cannot write BigInt by itself
(BigInt.prototype as unknown as { toJSON(): number }).toJSON = function (this: bigint) {
  return Number(this);
};
