export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

const navItems = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/routers', label: 'MikroTik' },
  { href: '/admin/tokens', label: 'Tokens' },
  { href: '/admin/profiles', label: 'Profiles' },
  { href: '/admin/sessions', label: 'Sessions' },
  { href: '/portal', label: 'Portal' },
];

export function renderAdminPage({ title, path, displayName, role, body }) {
  const safeTitle = escapeHtml(title);
  const safeName = escapeHtml(displayName);
  const safeRole = escapeHtml(role);
  const links = navItems.map((item) => {
    const active = item.href === path ? ' class="active"' : '';
    return `<a href="${item.href}"${active}>${escapeHtml(item.label)}</a>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle} · LOGICS_MEDIA</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Segoe UI, sans-serif; background: #f1f5f9; color: #10243A; }
    .shell { display: flex; min-height: 100vh; }
    aside { width: 240px; background: #10243A; color: #f8fafc; padding: 20px 14px; }
    aside h1 { margin: 0 0 4px; font-size: 18px; }
    aside p { margin: 0 0 20px; color: #cbd5e1; font-size: 12px; }
    nav { display: flex; flex-direction: column; gap: 6px; }
    nav a { color: #e2e8f0; text-decoration: none; padding: 10px 12px; border-radius: 8px; }
    nav a.active, nav a:hover { background: #008B8B; color: #fff; }
    .main { flex: 1; display: flex; flex-direction: column; }
    header { display: flex; justify-content: space-between; align-items: center; padding: 16px 24px; background: #fff; border-bottom: 1px solid #e2e8f0; }
    header button { background: #008B8B; color: #fff; border: 0; border-radius: 8px; padding: 8px 12px; cursor: pointer; }
    section { padding: 24px; }
    .card { background: #fff; border-radius: 12px; padding: 20px; max-width: 720px; }
  </style>
</head>
<body>
  <div class="shell">
    <aside>
      <h1>LOGICS_MEDIA</h1>
      <p>Enterprises · Wi-Fi Hotspot</p>
      <nav>${links}</nav>
    </aside>
    <div class="main">
      <header>
        <div>${safeName} · ${safeRole}</div>
        <button id="logout" type="button">Log out</button>
      </header>
      <section>
        <div class="card">
          <h2>${safeTitle}</h2>
          ${body}
        </div>
      </section>
    </div>
  </div>
  <script>
    document.getElementById('logout').addEventListener('click', async () => {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      const body = await response.json();
      window.location.href = body.redirect || '/login.html';
    });
  </script>
</body>
</html>`;
}

export function renderPortalPage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Portal · LOGICS_MEDIA</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; font-family: Segoe UI, sans-serif; background: #10243A; color: #10243A; }
    main { width: min(420px, calc(100% - 32px)); background: #fff; border-radius: 12px; padding: 24px; }
    a { color: #008B8B; }
  </style>
</head>
<body>
  <main>
    <h1>LOGICS_MEDIA</h1>
    <p>Customer portal placeholder. Token login will be added in a later step.</p>
    <p><a href="/login.html">Admin login</a></p>
  </main>
</body>
</html>`;
}
