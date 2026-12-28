#!/bin/bash
# Waits for the TEST project's secret key to be copied, then saves it to
# .env.development.local (never committed) without showing it.
cd "$(dirname "$0")/.." || exit 1
echo "Waiting... now click the copy icon next to the secret key in Supabase."
for _ in $(seq 180); do
  key="$(pbpaste)"
  # Supabase shows a shortened key on screen; only accept the full one.
  if [[ "$key" == sb_secret_* && ${#key} -ge 35 ]]; then
    (umask 077; printf 'SUPABASE_URL=https://xeybwasztxcidcdilueq.supabase.co\nSUPABASE_SERVICE_ROLE_KEY=%s\n' "$key" > .env.development.local)
    pbcopy < /dev/null
    echo "Saved. Tell Claude done."
    exit 0
  fi
  sleep 1
done
echo "No secret key was copied within 3 minutes. Run this again to retry."
exit 1
