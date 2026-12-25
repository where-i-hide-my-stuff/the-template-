import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// Time-based one-time codes (RFC 6238), as used by authenticator apps
const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const newSecret = () => Array.from(randomBytes(32), (b) => letters[b % 32]).join('');

export function totp(secret: string, step: number) {
  const bits = [...secret].map((c) => letters.indexOf(c).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', key).update(counter).digest();
  const number = mac.readUInt32BE(mac[mac.length - 1] & 15) & 0x7fffffff;
  return String(number % 1_000_000).padStart(6, '0');
}

// The matching 30-second step (one step of clock drift allowed), or undefined
export function matchStep(secret: string, code: string) {
  const now = Math.floor(Date.now() / 30_000);
  return [now - 1, now, now + 1].find((step) => timingSafeEqual(Buffer.from(totp(secret, step)), Buffer.from(code)));
}
