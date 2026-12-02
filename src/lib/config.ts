function getEnv(key: string, fallback?: string) {
  const v = process.env[key] ?? fallback;
  if (v === undefined) throw new Error(`Missing required env: ${key}`);
  return v;
}

export const config = {
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  appRef: process.env.APP_REFERENCE || 'LM-OPS-001',
  mikrotik: {
    name: process.env.MIKROTIK_NAME || 'MikroTik Router',
    host: getEnv('MIKROTIK_HOST', ''),
    port: parseInt(process.env.MIKROTIK_PORT || '8728', 10),
    user: getEnv('MIKROTIK_USER', ''),
    password: getEnv('MIKROTIK_PASSWORD', ''),
    tls: (process.env.MIKROTIK_USE_TLS || 'false') === 'true',
    timeout: parseInt(process.env.MIKROTIK_TIMEOUT || '7000', 10),
    allowInsecureApi: (process.env.MIKROTIK_ALLOW_INSECURE_API || 'false') === 'true',
  },
  admin: {
    username: getEnv('ADMIN_USERNAME', 'admin'),
    passwordHash: getEnv('ADMIN_PASSWORD_HASH', ''),
    sessionSecret: process.env.ADMIN_SESSION_SECRET || 'dev-insecure-session-secret-change-me',
    displayName: process.env.ADMIN_DISPLAY_NAME || 'Administrator',
    role: process.env.ADMIN_ROLE || 'Administrator',
  },
  branding: {
    company: process.env.BRAND_COMPANY || 'LOGICS_MEDIA',
    businessName: process.env.BRAND_BUSINESS_NAME || 'LOGICS_MEDIA ENTERPRISES',
    subtitle: process.env.BRAND_SUBTITLE || 'Enterprises · Wi-Fi Hotspot',
    portalHeading: process.env.PORTAL_HEADING || 'Welcome to LOGICS_MEDIA Wi-Fi',
    welcomeMessage: process.env.PORTAL_WELCOME_MESSAGE || 'Enter your Wi-Fi access token to connect.',
    ssid: process.env.HOTSPOT_SSID || 'LOGICS_MEDIA',
    logoUrl: process.env.PORTAL_LOGO_URL || '',
    primaryColor: process.env.PORTAL_PRIMARY_COLOR || '#008B8B',
    secondaryColor: process.env.PORTAL_SECONDARY_COLOR || '#10243A',
    helpText: process.env.PORTAL_HELP_TEXT || 'If you have trouble connecting, contact support or request a token via WhatsApp.',
    terms: process.env.PORTAL_TERMS || 'By connecting you agree to acceptable use of this network.',
  },
  whatsapp: {
    groupLink: process.env.WHATSAPP_GROUP_LINK || '',
    requestNumber: process.env.WHATSAPP_REQUEST_NUMBER || '',
    requestTemplate: process.env.WHATSAPP_REQUEST_TEMPLATE || 'Hello Logics_Media Enterprises,\n\nI would like to request a Wi-Fi access token.\n\nNetwork: LOGICS_MEDIA\nRequest: New Wi-Fi Token\n\nThank you.',
  },
};