import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const libDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(libDir, '../../.env') });

function readEnv(key, fallback) {
  const value = process.env[key];
  if (value === undefined || value === '') return fallback;
  return value;
}

export const config = {
  port: Number.parseInt(readEnv('PORT', '3000'), 10),
  appUrl: readEnv('APP_URL', 'http://localhost:3000'),
  admin: {
    username: readEnv('ADMIN_USERNAME', 'admin'),
    passwordHash: readEnv('ADMIN_PASSWORD_HASH', ''),
    sessionSecret: readEnv('ADMIN_SESSION_SECRET', 'dev-insecure-session-secret-change-me'),
    displayName: readEnv('ADMIN_DISPLAY_NAME', 'Administrator'),
    role: readEnv('ADMIN_ROLE', 'Administrator'),
  },
  mikrotik: {
    name: readEnv('MIKROTIK_NAME', 'MikroTik Router'),
    host: readEnv('MIKROTIK_HOST', ''),
    port: Number.parseInt(readEnv('MIKROTIK_PORT', '8728'), 10),
    user: readEnv('MIKROTIK_USER', ''),
    password: readEnv('MIKROTIK_PASSWORD', ''),
    tls: readEnv('MIKROTIK_USE_TLS', 'false') === 'true',
    timeout: Number.parseInt(readEnv('MIKROTIK_TIMEOUT', '7000'), 10),
  },
};
