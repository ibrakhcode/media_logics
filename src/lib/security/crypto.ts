import crypto from 'crypto';
export function sha256Hex(input: string): string { return crypto.createHash('sha256').update(input).digest('hex'); }
export function timingSafeEqualHex(a: string, b: string): boolean {
  try { const ba = Buffer.from(a, 'hex'); const bb = Buffer.from(b, 'hex'); if (ba.length !== bb.length) return false; return crypto.timingSafeEqual(ba, bb); } catch { return false; }
}
export function hmac(value: string, secret: string): string { return crypto.createHmac('sha256', secret).update(value).digest('hex'); }
export function randomId(bytes = 16): string { return crypto.randomBytes(bytes).toString('hex'); }
