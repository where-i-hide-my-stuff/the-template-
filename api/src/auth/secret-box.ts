import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

// Encrypts 2FA secrets in the database (AES-256-GCM). Changing the key disables existing 2FA entries
const key = () =>
  createHash('sha256')
    .update(`totp:${process.env.TOTP_KEY || process.env.JWT_SECRET}`)
    .digest();

export function seal(text: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return ['v1', ...[iv, cipher.getAuthTag(), data].map((part) => part.toString('base64'))].join('.');
}

export function open(stored: string) {
  if (!stored.startsWith('v1.')) return stored; // saved before encryption
  const [iv, tag, data] = stored
    .split('.')
    .slice(1)
    .map((part) => Buffer.from(part, 'base64'));
  const decipher = createDecipheriv('aes-256-gcm', key(), iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
