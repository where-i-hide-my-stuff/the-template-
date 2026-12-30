import { ValidateBy } from 'class-validator';

// Attackers try these words first, with numbers and signs around them
const words =
  'password passwort passw pass motdepasse admin administrator root login user guest welcome hello secret changeme ' +
  'default letmein trustno test testing qwerty qwertz azerty asdf asdfgh asdfghjkl zxcvbn zxcvbnm qazwsx abc abcd ' +
  'abcdef iloveyou loveyou sunshine princess dragon monkey master shadow freedom whatever computer internet google ' +
  'facebook samsung iphone football baseball basketball soccer superman batman starwars pokemon michael jennifer ' +
  'jordan charlie ashley daniel jessica liverpool barcelona realmadrid chelsea arsenal juventus lebanon beirut habibi';
const known = new Set(words.split(' '));

const rows = [
  '01234567890123456789',
  'abcdefghijklmnopqrstuvwxyz',
  'qwertyuiopasdfghjklzxcvbnm',
  '1q2w3e4r5t6y7u8i9o0p',
];
const sequences = [...rows, ...rows.map((row) => [...row].reverse().join(''))];

const letters: Record<string, string> = {
  '@': 'a',
  '4': 'a',
  '3': 'e',
  '1': 'i',
  '!': 'i',
  '0': 'o',
  $: 's',
  '5': 's',
};

export function isEasyPassword(password: string) {
  const text = password.toLowerCase();
  if (new Set(text).size < 4 || sequences.some((row) => row.includes(text))) return true;
  // "P@ssw0rd!" and "Welcome2026" are still the words password and welcome
  const middle = text.replace(/^[^a-z]+/, '').replace(/[^a-z]+$/, '');
  const word = middle.replace(/[^a-z]/g, (sign) => letters[sign] ?? '');
  return known.has(word) && text.length - middle.length <= 8;
}

export const NotEasy = () =>
  ValidateBy({
    name: 'notEasy',
    validator: {
      // A wrong length has its own message, and one message at a time is enough
      validate: (value: unknown) =>
        typeof value !== 'string' || value.length < 8 || value.length > 72 || !isEasyPassword(value),
      defaultMessage: () => 'This password is easy to guess. Try three or four unrelated words',
    },
  });
