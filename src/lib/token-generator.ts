import crypto from 'crypto';

export function generateToken(prefix = 'LOG', format: 'LOG-XXXX-XXXX' | 'LOG-XXXXXX' | 'PIN6' | 'CODE6' = 'LOG-XXXX-XXXX') {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = (n: number) => Array.from({ length: n }, () => chars[crypto.randomInt(0, chars.length)]).join('');
  if (format === 'PIN6') return String(crypto.randomInt(100000, 999999));
  if (format === 'CODE6') return pick(6);
  if (format === 'LOG-XXXXXX') return `${prefix}-${pick(6)}`;
  return `${prefix}-${pick(4)}-${pick(4)}`;
}
