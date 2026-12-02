# LOGICS_MEDIA ENTERPRISES – MikroTik Wi-Fi Hotspot Management System (Next.js)

**Token-based hotspot management system built with Next.js App Router, TypeScript, Tailwind CSS, and RouterOS API.**

- **Brand:** LOGICS_MEDIA ENTERPRISES (`Enterprises · Wi-Fi Hotspot`)
- **Source of truth:** MikroTik RouterOS only (hotspot users/tokens, profiles, active sessions, router info/config/logs). **No external database**.
- **Initial scope:** Token-only access (no payments/revenue/transactions). Router operations run **server-side** only.

> **Important:** This project implements RouterOS integration and UI/API flows, but features that require a physical MikroTik/router credentials/network access **must be tested on real hardware**. Where unverified, this README provides clear test procedures instead of claiming success.

## Tech Stack
- Next.js App Router, TypeScript, React
- Tailwind CSS (+ utility components), Lucide React
- Zod (input validation), `node-routeros` (RouterOS API)
- Recharts dependency included for future charts (not required for core modules)

## Project Structure
```
src/
  app/
    admin/(panel)/        # Protected admin modules (sidebar/topbar shell)
      page.tsx            # Dashboard
      routers/            # Router registration & config assistant
      customers/          # Customer management
      tokens/             # Token generation/management/vouchers
      profiles/           # Hotspot user profiles
      sessions/           # Active sessions
      branding/           # Portal branding (env-backed preview/config)
      settings/           # Settings, logs, backup, logout
    admin/login/          # Admin login
    portal/               # Customer captive portal (mobile-first)
    api/                  # Secure server-side API routes (RouterOS)
  components/             # Layout, UI primitives, module components
  lib/
    mikrotik/             # RouterOS client + domain helpers (info, hotspot, sessions, backup, tokens)
    auth/                 # Session/cookie auth helpers
    security/             # CSRF, rate limiting, crypto
    validation/           # Zod schemas
    config.ts, dashboard.ts, token-generator.ts, utils.ts
  types/
mikrotik/
  setup.rsc               # Non-destructive RouterOS setup template (review before use)
  hotspot/                # login.html, logout.html, status.html, error.html
  README.md               # Hotspot file integration notes
.env.example
```

## Modules & Routes (Admin)
- `/admin` Dashboard (live RouterOS metrics, system info, active sessions, expiry status note)
- `/admin/routers` Add/Link MikroTik (env-based credentials, test/connect/disconnect/refresh)
- `/admin/routers/configuration` Configuration assistant (inspect snapshot, checklist, backup, safe apply guard)
- `/admin/customers` Customer/user management from RouterOS users/sessions
- `/admin/tokens` Token generation, listing, actions, printable voucher sheets
- `/admin/profiles` Hotspot user profile management
- `/admin/sessions` Active session listing and disconnect
- `/admin/branding` Branding preview/config (env/local config; persistent UI save not available without approved storage)
- `/admin/settings` Router/admin settings info, logs, backup, logout
- `/portal` Customer portal (token entry, WhatsApp actions, help/terms)

## API Endpoints (server-side, admin-protected unless noted)
- Router: `GET/POST /api/router/status`, `GET /api/router/info`, `POST /api/router/connect`, `POST /api/router/disconnect`, `GET /api/router/interfaces`, `GET /api/router/configuration`, `POST /api/router/backup`, `POST /api/router/setup/preview`, `POST /api/router/setup/apply`
- Tokens: `GET/POST /api/tokens`, `GET/PATCH/DELETE /api/tokens/[id]`, `POST /api/tokens/bulk`, `POST /api/tokens/[id]/disable`, `POST /api/tokens/[id]/enable`, `POST /api/tokens/validate-public` (public, rate-limited, for portal UX only; MikroTik enforces access)
- Profiles: `GET/POST /api/profiles`, `GET/PATCH/DELETE /api/profiles/[id]`
- Customers: `GET /api/customers`, `GET /api/customers/[id]`, `POST /api/customers/[id]/disconnect|disable|enable`
- Sessions: `GET /api/sessions`, `POST /api/sessions/[id]/disconnect`
- Dashboard: `GET /api/admin/dashboard`
- Branding: `GET/PATCH /api/branding` (PATCH returns not-persisted without approved storage)
- Logs: `GET /api/logs`
- Auth: `POST /api/auth/login`, `POST /api/auth/logout`

All state-changing admin endpoints require authenticated session cookie and CSRF token; inputs validated with Zod; RouterOS errors handled with structured JSON. No unrestricted RouterOS command execution endpoint is exposed.

## Environment Configuration
1. Copy `.env.example` to `.env` and set values:
   - Router: `MIKROTIK_NAME`, `MIKROTIK_HOST`, `MIKROTIK_PORT` (8729 TLS preferred), `MIKROTIK_USER`, `MIKROTIK_PASSWORD`, `MIKROTIK_USE_TLS`, `MIKROTIK_TIMEOUT`
   - App: `APP_URL` (**must not be localhost for customer portal access from phones**), `APP_REFERENCE`
   - Admin: `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH` (SHA-256 hex), `ADMIN_SESSION_SECRET`, display fields
   - Branding/Portal/WhatsApp variables as needed
2. **Do not hardcode credentials.** Router/admin secrets remain server-side env vars and are never returned to browser.

### Generate Admin Password Hash (PowerShell)
```powershell
$pwd = 'YourStrongPassword'
$bytes = [System.Text.Encoding]::UTF8.GetBytes($pwd)
$hash = [System.Security.Cryptography.SHA256]::Create().ComputeHash($bytes)
($hash | ForEach-Object { $_.ToString('x2') }) -join ''
```
Set result as `ADMIN_PASSWORD_HASH` and restart server.

## Install & Run (Development)
```bash
npm install
npm run dev
```
Open: `http://localhost:3000/admin/login` (admin), `http://localhost:3000/portal` (customer). Admin default hash in `.env.example` corresponds to `Iman@4687` (change for production).

## Production / Windows 11 Continuous Run
```powershell
npm install
npm run build
npm start
```
To keep running and auto-start on boot (example with PM2):
```powershell
npm install -g pm2 pm2-windows-startup
pm2-startup install
pm2 start npm --name logics-hotspot-next -- run start
pm2 save
```
- Ensure `APP_URL` points to a LAN IP/hostname or secured public HTTPS URL reachable by client phones (not localhost).
- Use a persistent Node.js server (no serverless assumptions for in-process behavior).
- Restrict RouterOS API access to trusted server, prefer API-SSL (8729), and never expose RouterOS API publicly.

## MikroTik Integration Notes
- **Source of truth:** tokens = `/ip/hotspot/user`, profiles = `/ip/hotspot/user/profile`, sessions = `/ip/hotspot/active`, router/system info via RouterOS print endpoints.
- **Registration/connection:** env-based; app validates/test-connects from server before reporting success.
- **Configuration assistant:** inspects existing config (resource/routerboard/identity, interfaces, addresses, DHCP client/server, bridge, hotspot, profiles, firewall, DNS), shows checklist, supports backup; apply is guarded (no unsafe automatic changes). Never assumes ether1, never runs/imports UpesiLipa config.
- **Token generation:** creates real hotspot users and confirms existence on RouterOS before reporting success. Statuses derived from router records (heuristics where RouterOS does not explicitly track "unused/used" history).
- **Expiry/limits:** supports storing absolute expiry metadata and profile/session limits; autonomous router-enforced expiry must be configured and verified on-router (see `mikrotik/setup.rsc` scheduler template). **Test expiry after router restart**.
- **Captive portal:** `src/app/portal` captures MikroTik redirect params and posts credentials to RouterOS login (`link-login`/`link-login-only`), supports HTTP-CHAP response computation in browser when MD5 is available; RouterOS performs actual authentication/authorization. Hotspot HTML templates provided in `mikrotik/hotspot/`.
- **Walled garden:** allow only minimum required portal host/assets before auth (template in setup script; adjust to actual portal domain/IP). WhatsApp pre-auth access is network-dependent and must be tested.
- **Backups:** `/api/router/backup` and admin UI trigger RouterOS backup; create/verify before configuration changes.

See `mikrotik/README.md` and `mikrotik/setup.rsc` for template scripts and hotspot file deployment (review and adapt interfaces/subnets/hotspot/device-mode).

## Security Controls Implemented
- Server-side admin session with HTTP-only cookie, SameSite, secure flag on HTTPS; CSRF token for state-changing admin requests.
- Login and token/portal validation rate limiting (in-memory).
- Zod validation on API inputs; authorization checks on admin routes; structured errors.
- RouterOS access only from server; credentials never exposed to browser; no arbitrary command endpoint.

> Production hardening recommendations: run behind HTTPS reverse proxy, rotate `ADMIN_SESSION_SECRET`, use least-privilege RouterOS API user, restrict API by firewall, and consider persistent/distributed rate limiting and audit storage if approved.

## Testing & Verification (run against real MikroTik where applicable)
```bash
npm run lint
npm run typecheck
npm run build
```
Manual/functional tests (requires configured router and test clients):
- **Router:** connect/test with valid & invalid creds, handle offline/timeouts, fetch identity/model/ROS/CPU/memory, detect hotspot/config.
- **Tokens:** generate single/multiple, confirm on MikroTik, uniqueness, enable/disable/delete, profile assignment.
- **Profiles:** create/edit/delete/list real user profiles and verify in RouterOS.
- **Customers/Sessions:** list, filter states, disconnect active session and verify removal.
- **Portal flow:** connect phone to hotspot, captive redirect, valid token -> MikroTik grants access (verify internet), invalid/expired/disabled -> rejected, device/speed/data limits enforced by RouterOS profile/user limits.
- **Expiry:** configure verified on-router expiry, test first-login/calendar behavior, router restart persistence, reuse blocked.
- **Security:** unauthenticated admin API access denied, CSRF enforced, rate limits triggered, no secrets in browser responses.
- **UI:** all nav/routes/forms render, loading/empty/error states, no silent zeros on router query failure.

**Not claimed as verified in this environment:** end-to-end RouterOS operations, captive portal redirect on real hotspot, CHAP behavior on target router/browser, autonomous expiry enforcement, and runtime build/lint/typecheck execution results without installing deps on target machine.

## Known Limitations (Current Implementation)
- Branding/settings edits are environment/config-driven; `PATCH /api/branding` does not persist without an approved storage mechanism.
- No external database and no persistent historical analytics/customer/payment records.
- In-memory rate limiting/state is per-process; expiry helpers require a running server and/or verified RouterOS scheduler/scripts for autonomous enforcement.
- Recharts and some UI primitives are scaffolded; dashboard focuses on live RouterOS data and does not fabricate analytics.

## Windows 11 Notes
- Designed to run on Windows 11 with Node.js 20+ (`npm install`, `npm run build`, `npm start` or PM2). Ensure firewall allows inbound access to app port from hotspot network if portal hosted locally.

## License
Apache-2.0 • LOGICS_MEDIA ENTERPRISES
