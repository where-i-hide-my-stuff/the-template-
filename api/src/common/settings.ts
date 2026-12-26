// Reads settings from the environment. Blank means the default; a wrong value stops the app
// at start with a clear message, instead of being ignored
export function wholeNumber(name: string, fallback: number, min = 0) {
  const text = process.env[name]?.trim();
  if (!text) return fallback;
  const value = Number(text);
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(value) || value < min) {
    throw new Error(`${name} must be a whole number of ${min} or more, not "${text}"`);
  }
  return value;
}

export function trueOrFalse(name: string, fallback: boolean) {
  const text = process.env[name]?.trim();
  if (!text) return fallback;
  if (text !== 'true' && text !== 'false') throw new Error(`${name} must be true or false, not "${text}"`);
  return text === 'true';
}

export function required(name: string, hint = 'see .env.example') {
  const text = process.env[name]?.trim();
  if (!text) throw new Error(`Set ${name}, ${hint}`);
  return text;
}
