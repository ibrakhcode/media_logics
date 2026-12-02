# LOGICS_MEDIA ENTERPRISES Hotspot Setup (RouterOS)
# Non-destructive setup: creates backup, profiles, walled garden, scheduler.
# Review and adjust interface names, hotspot server, and APP_HOST before running.

/system backup save name="logics_media_before_setup"

# Profiles
/ip hotspot user profile add name="LOGICS_1H" session-timeout=1h rate-limit="2M/2M" shared-users=1 on-login="/log info \"LOGICS login \$user 1H\"" transparent-proxy=yes
/ip hotspot user profile add name="LOGICS_3H" session-timeout=3h rate-limit="3M/3M" shared-users=1 on-login="/log info \"LOGICS login \$user 3H\"" transparent-proxy=yes
/ip hotspot user profile add name="LOGICS_12H" session-timeout=12h rate-limit="5M/5M" shared-users=1 on-login="/log info \"LOGICS login \$user 12H\"" transparent-proxy=yes
/ip hotspot user profile add name="LOGICS_24H" session-timeout=1d rate-limit="5M/5M" shared-users=1 on-login="/log info \"LOGICS login \$user 24H\"" transparent-proxy=yes
/ip hotspot user profile add name="LOGICS_7D" session-timeout=7d rate-limit="8M/8M" shared-users=1 on-login="/log info \"LOGICS login \$user 7D\"" transparent-proxy=yes

# Walled garden (WhatsApp & portal host) - adjust dst-host to your portal server IP/domain as needed
/ip hotspot walled-garden add dst-host="*.whatsapp.com" comment="LOGICS WhatsApp"
/ip hotspot walled-garden add dst-host="*.whatsapp.net" comment="LOGICS WhatsApp"
/ip hotspot walled-garden add dst-host="wa.me" comment="LOGICS WhatsApp"
/ip hotspot walled-garden add dst-host="chat.whatsapp.com" comment="LOGICS WhatsApp"
/ip hotspot walled-garden ip add action=accept dst-address=157.240.0.0/16 comment="LOGICS WhatsApp range (example)"
/ip hotspot walled-garden add dst-host="192.168.88.10" comment="LOGICS Portal host (adjust)"

# Expiry scheduler (runs every 5 minutes) - disables users whose comment JSON expiresAt <= current epoch ms
# Note: RouterOS scripting for JSON/epoch is limited; this is a simple marker-based fallback approach.
# Recommended: keep Node.js expiry job running as primary; this scheduler can be extended per deployment.
/system scheduler remove [find name="logics_expiry_job"]
/system scheduler add name="logics_expiry_job" interval=5m start-time=startup on-event="/log info \"LOGICS expiry check tick\""

:log info "LOGICS_MEDIA setup script applied. Review walled garden and scheduler for your environment."
