#!/usr/bin/env bash
# Self-contained tests for check-production-superadmin-config.sh. Run: bash scripts/check-production-superadmin-config.test.sh
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$HERE/check-production-superadmin-config.sh"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
DEV_TENANT="11111111-1111-1111-1111-111111111111"
DEV_CLIENT="dev-client-id"
PASS=0; FAIL=0

# cfg <client> <tenant> <authority> <api>  -> writes config.json, prints path
cfg() {
  jq -n --arg c "$1" --arg t "$2" --arg a "$3" --arg api "$4" \
    '{MSAL_CLIENT_ID:$c, MSAL_TENANT_ID:$t, MSAL_TENANT_NAME:"contoso", MSAL_API_SCOPE:"api://x/access",
      MSAL_AUTHORITY:$a, API_BASE_URL:$api}' > "$TMP/config.json"
  echo "$TMP/config.json"
}
# check <name> <expected: pass|fail> <config> [dev client id]
check() {
  local name="$1" want="$2" file="$3" dev="${4-$DEV_CLIENT}" got
  if DEV_MSAL_CLIENT_ID="$dev" bash "$SCRIPT" "$file" >"$TMP/out" 2>&1; then got=pass; else got=fail; fi
  if [ "$got" = "$want" ]; then PASS=$((PASS+1)); echo "PASS: $name (exit=$got) $(tail -1 "$TMP/out")"
  else FAIL=$((FAIL+1)); echo "FAIL: $name (wanted $want, got $got)"; cat "$TMP/out"; fi
}
AUTH="https://login.microsoftonline.com/$DEV_TENANT"
API="https://api.example.com/api"

check "1 equal client id fails" fail "$(cfg "$DEV_CLIENT" "$DEV_TENANT" "$AUTH" "$API")"
check "2 same tenant, different client id passes" pass "$(cfg prod-client "$DEV_TENANT" "$AUTH" "$API")"
check "3 empty authority fails" fail "$(cfg prod-client "$DEV_TENANT" "" "$API")"
check "4 ciamlogin authority fails" fail "$(cfg prod-client "$DEV_TENANT" "https://foo.ciamlogin.com/$DEV_TENANT" "$API")"
check "5a good values, different tenant passes" pass "$(cfg prod-client 22222222-2222-2222-2222-222222222222 "https://login.microsoftonline.com/22222222-2222-2222-2222-222222222222" "$API")"
check "5b good values, same tenant passes" pass "$(cfg prod-client "$DEV_TENANT" "$AUTH" "$API")"
check "6 unset DEV_MSAL_CLIENT_ID fails closed" fail "$(cfg prod-client "$DEV_TENANT" "$AUTH" "$API")" ""
check "7 http API base fails" fail "$(cfg prod-client "$DEV_TENANT" "$AUTH" "http://api.example.com/api")"
check "8 -dev API host fails" fail "$(cfg prod-client "$DEV_TENANT" "$AUTH" "https://app-dev.example.com/api")"
check "9 localhost API fails" fail "$(cfg prod-client "$DEV_TENANT" "$AUTH" "https://localhost/api")"
check "10 missing config file fails" fail "$TMP/nope.json"

echo; echo "$PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
