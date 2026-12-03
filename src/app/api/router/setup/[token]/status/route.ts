import { NextResponse } from 'next/server';
import { readRouterSetup } from '@/lib/router-setup-store';

export const dynamic = 'force-dynamic';

function phonePortal(portalUrl: string) {
  try {
    const url = new URL(portalUrl);
    if (url.port === '3000') url.port = '';
    url.pathname = '/portal/status';
    url.search = '';
    return url.toString().replace(/\/$/, '');
  } catch {
    return portalUrl.replace(':3000', '').replace(/\/portal\/?$/, '') + '/portal/status';
  }
}

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const setup = await readRouterSetup(token);
  if (!setup?.portalUrl) return new NextResponse('Status page was not found.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const target = `${phonePortal(setup.portalUrl)}?mac=$(mac)&user=$(username)&ip=$(ip)`;
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta http-equiv="refresh" content="0; url=${escapeHtml(target)}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Wi-Fi usage</title>
</head>
<body>
  <p><a href="${escapeHtml(target)}">Open usage</a></p>
  <script>window.location.replace(${JSON.stringify(target)});</script>
</body>
</html>`;
  return new NextResponse(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
