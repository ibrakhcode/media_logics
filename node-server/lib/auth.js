import crypto from 'crypto';
import { config } from './config.js';

export const ADMIN_COOKIE = 'lm_admin_session';

export function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function timingSafeEqualHex(a, b) {
  try {
    const left = Buffer.from(a, 'hex');
    const right = Buffer.from(b, 'hex');
    if (left.length === 0 || left.length !== right.length) return false;
    return crypto.timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

export function sessionToken() {
  return crypto
    .createHmac('sha256', config.admin.sessionSecret)
    .update(`${config.admin.username}:${config.admin.passwordHash}`)
    .digest('hex');
}

export function verifyAdminCredentials(username, password) {
  if (username !== config.admin.username) return false;
  return timingSafeEqualHex(sha256Hex(password), String(config.admin.passwordHash || '').toLowerCase());
}

export function isAdminAuthed(cookies) {
  return cookies?.[ADMIN_COOKIE] === sessionToken();
}
