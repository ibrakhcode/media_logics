import { z } from 'zod';

export const loginSchema = z.object({ username: z.string().min(1), password: z.string().min(1) });
export const connectRouterSchema = z.object({ testOnly: z.boolean().optional() });
export const tokenCreateSchema = z.object({
  quantity: z.number().int().min(1).max(100).default(1),
  profile: z.string().min(1),
  prefix: z.string().min(1).max(10).optional(),
  format: z.enum(['LOG-XXXX-XXXX','LOG-XXXXXX','PIN6']).default('LOG-XXXX-XXXX'),
  separatePassword: z.boolean().optional(),
  expiryHours: z.number().positive().optional(),
});
export const tokenPatchSchema = z.object({ action: z.enum(['disable','enable']).optional(), profile: z.string().optional() });
export const profileSchema = z.object({
  name: z.string().min(1),
  rateLimit: z.string().optional(),
  sharedUsers: z.number().int().positive().optional(),
  sessionTimeout: z.string().optional(),
  idleTimeout: z.string().optional(),
  onLogin: z.string().optional(),
  onLogout: z.string().optional(),
});
export const brandingSchema = z.object({
  businessName: z.string().optional(),
  portalHeading: z.string().optional(),
  welcomeMessage: z.string().optional(),
  logoUrl: z.string().optional(),
  primaryColor: z.string().optional(),
  secondaryColor: z.string().optional(),
  whatsappGroupLink: z.string().optional(),
  whatsappRequestNumber: z.string().optional(),
  helpText: z.string().optional(),
  terms: z.string().optional(),
  requestTemplate: z.string().optional(),
  ssid: z.string().optional(),
  supportPhone: z.string().optional(),
  look: z.string().max(40).optional(),
  announcement: z.string().max(240).optional(),
  announcementDays: z.number().int().min(0).max(365).optional(),
});
