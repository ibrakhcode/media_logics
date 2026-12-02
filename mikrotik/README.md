# MikroTik Hotspot Files (LOGICS_MEDIA)

Copy the files in `hotspot/` to your router hotspot HTML directory (WinBox Files: usually `/hotspot` or `/flash/hotspot`) for the relevant hotspot server profile.

- `login.html` - captive login page (supports HTTP-CHAP when enabled via `$(chap-id)`/`md5.js`, and posts to RouterOS login). Can be adapted to redirect to the external Next.js portal: `http(s)://<APP_HOST>/portal?link-login=$(link-login)&link-login-only=$(link-login-only)&link-orig=$(link-orig)&mac=$(mac)&ip=$(ip)&chap-id=$(chap-id)&chap-challenge=$(chap-challenge)&error=$(error)`.
- `logout.html`, `status.html`, `error.html` - standard hotspot pages.

## Important
- Do **not** use `localhost` as customer-facing portal URL. Use the Windows server LAN IP/hostname or a secured public HTTPS URL reachable from client phones.
- Configure walled garden to allow only required portal host/assets before authentication.
- Ensure the hotspot server profile login method (PAP/CHAP) matches your client flow. If CHAP is enabled, the portal/client must compute the correct CHAP response; RouterOS enforces authentication.
- `setup.rsc` is a non-destructive template (backup + example profiles/walled-garden/scheduler placeholder). Review interfaces, subnets, hotspot config, and device-mode requirements before applying any changes.
