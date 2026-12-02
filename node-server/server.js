import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { config } from './lib/config.js';
import { ADMIN_COOKIE, isAdminAuthed, sessionToken, verifyAdminCredentials } from './lib/auth.js';
import { renderAdminPage, renderPortalPage } from './lib/layout.js';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(rootDir, 'public')));

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid input' });
    return;
  }

  const { username, password } = parsed.data;
  let valid = false;
  try {
    valid = verifyAdminCredentials(username, password);
  } catch {
    valid = false;
  }

  if (!valid) {
    res.status(401).json({ ok: false, error: 'Invalid credentials' });
    return;
  }

  const secure = Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https');
  res.cookie(ADMIN_COOKIE, sessionToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 60 * 60 * 12 * 1000,
  });
  res.json({ ok: true, redirect: '/admin' });
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie(ADMIN_COOKIE, { path: '/' });
  res.json({ ok: true, redirect: '/login.html' });
});

app.get('/', (req, res) => {
  if (isAdminAuthed(req.cookies)) {
    res.redirect('/admin');
    return;
  }
  res.redirect('/login.html');
});

const adminPages = [
  { path: '/admin', title: 'Dashboard' },
  { path: '/admin/routers', title: 'MikroTik' },
  { path: '/admin/tokens', title: 'Tokens' },
  { path: '/admin/profiles', title: 'Profiles' },
  { path: '/admin/sessions', title: 'Sessions' },
];

for (const page of adminPages) {
  app.get(page.path, (req, res) => {
    if (!isAdminAuthed(req.cookies)) {
      res.redirect('/login.html');
      return;
    }
    res.type('html').send(renderAdminPage({
      title: page.title,
      path: page.path,
      displayName: config.admin.displayName,
      role: config.admin.role,
      body: '<p>This module is not built yet.</p>',
    }));
  });
}

app.get('/portal', (req, res) => {
  res.type('html').send(renderPortalPage());
});

app.listen(config.port, () => {
  console.log(`LOGICS_MEDIA node server listening on http://localhost:${config.port}`);
});
