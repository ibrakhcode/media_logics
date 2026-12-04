import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const n = String(url.searchParams.get('n') || '255614818024').replace(/[^0-9]/g, '') || '255614818024';
  const t = url.searchParams.get('t') || 'Hello, I need a Wi-Fi token.';
  const text = encodeURIComponent(t);
  const ua = req.headers.get('user-agent') || '';
  const android = /android/i.test(ua);
  const waApp = `whatsapp://send?phone=${n}&text=${text}`;
  const waIntent = `intent://send?phone=${n}&text=${text}#Intent;scheme=whatsapp;package=com.whatsapp;end`;
  const waBiz = `intent://send?phone=${n}&text=${text}#Intent;scheme=whatsapp;package=com.whatsapp.w4b;end`;
  const smsTo = `intent://send/+${n}#Intent;scheme=smsto;package=com.whatsapp;end`;
  const primary = android ? smsTo : waApp;
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>WhatsApp</title>
  <style>
    body { font-family: sans-serif; background: #0b1628; color: #fff; margin: 0; padding: 24px; text-align: center; }
    a { display: block; margin: 12px 0; padding: 14px; border-radius: 12px; text-decoration: none; font-weight: 700; }
    .go { background: #25d366; color: #052e16; }
    .alt { background: #1e3a5f; color: #fff; }
  </style>
</head>
<body>
  <p>Inafungua WhatsApp app...</p>
  <a class="go" href="${primary}">Fungua WhatsApp app</a>
  <a class="alt" href="${waIntent}">WhatsApp</a>
  <a class="alt" href="${waApp}">WhatsApp direct</a>
  <a class="alt" href="${waBiz}">WhatsApp Business</a>
  <iframe id="w" style="display:none;width:0;height:0;border:0"></iframe>
  <script>
    (function () {
      var iframe = document.getElementById('w');
      iframe.src = ${JSON.stringify(waApp)};
      setTimeout(function () { window.location.href = ${JSON.stringify(primary)}; }, 250);
    })();
  </script>
</body>
</html>`;
  return new NextResponse(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
