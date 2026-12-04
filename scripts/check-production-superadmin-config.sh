#!/usr/bin/env bash
# Guard for the production config.json of rs-superadmin. Used by .github/workflows/promote.yml.
#
# Usage: DEV_MSAL_CLIENT_ID=<dev client id> scripts/check-production-superadmin-config.sh <config.json>
#
# Rules:
#   - every key must be non-empty (MSAL_AUTHORITY included, it is required in production);
#   - API_BASE_URL must be https:// and must not point at a dev or local host;
#   - MSAL_AUTHORITY must start with https://login.microsoftonline.com/ (workforce form);
#   - MSAL_CLIENT_ID must differ from DEV_MSAL_CLIENT_ID (fail closed when either is empty).
# The tenant id MAY equal dev's: production shares dev's workforce tenant but has its own app
# registration, and the API rejects tokens whose audience (client id) is not production's.
set -euo pipefail

CONFIG="${1:-}"
if [ -z "$CONFIG" ] || [ ! -f "$CONFIG" ]; then
  echo "::error title=Usage::Config file not found. Usage: $0 <config.json>"
  exit 1
fi

get() { jq -r --arg k "$1" '.[$k] // ""' "$CONFIG"; }

missing=""
for k in MSAL_CLIENT_ID MSAL_TENANT_ID MSAL_TENANT_NAME MSAL_API_SCOPE MSAL_AUTHORITY API_BASE_URL; do
  if [ -z "$(get "$k")" ]; then missing="$missing $k"; fi
done
if [ -n "$missing" ]; then
  echo "::error title=Missing production variables::Empty in config.json:$missing. Set the matching VITE_* on the 'production' environment with: gh variable set <NAME> --env production -R <repo> --body <value>."
  exit 1
fi

API="$(get API_BASE_URL)"
AUTHORITY="$(get MSAL_AUTHORITY)"
CLIENT_ID="$(get MSAL_CLIENT_ID)"

case "$API" in
  https://*) ;;
  *) echo "::error title=Bad production variable::VITE_API_BASE_URL must be an https:// URL."; exit 1 ;;
esac
case "$API" in
  *-dev*|*localhost*) echo "::error title=Dev value on production::VITE_API_BASE_URL still points at a dev or local host."; exit 1 ;;
esac

case "$AUTHORITY" in
  https://login.microsoftonline.com/*) ;;
  *) echo "::error title=Bad production variable::VITE_MSAL_AUTHORITY must start with https://login.microsoftonline.com/ (workforce tenant), e.g. https://login.microsoftonline.com/<tenant-id>."; exit 1 ;;
esac

if [ -z "${DEV_MSAL_CLIENT_ID:-}" ]; then
  echo "::error title=Missing dev reference::Repository variable DEV_MSAL_CLIENT_ID must be set (the dev environment's VITE_MSAL_CLIENT_ID) so production can prove it does not reuse it."
  exit 1
fi
if [ "$CLIENT_ID" = "$DEV_MSAL_CLIENT_ID" ]; then
  echo "::error title=Dev value on production::VITE_MSAL_CLIENT_ID equals the dev environment's client id."
  exit 1
fi

echo "$CONFIG is complete and holds no dev client id."
