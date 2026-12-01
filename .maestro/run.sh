#!/usr/bin/env bash
# Runs the Maestro suite on the connected Pixel against the installed debug
# build (Metro must be running on 8081).
#
#   ./run.sh                     # read-only flows for the signed-in account
#   ACCOUNT=regular ./run.sh     # only the flows for a non-ambassador account
#   ALLOW_SPEND=1 ./run.sh       # also flows that spend gems (AI calls)
#   ALLOW_WRITES=1 ./run.sh      # also flows that write real data on preview
#
# ACCOUNT: ambassador (default) | regular. Flows that don't care about the
# account carry the `any-account` tag and always run.
set -euo pipefail
cd "$(dirname "$0")"

ACCOUNT="${ACCOUNT:-ambassador}"
DEVICE="${DEVICE:-09291FDD4003PH}"
include="any-account,${ACCOUNT}"
exclude="manual"
[ "${ALLOW_SPEND:-0}" = "1" ] || exclude="${exclude},spends-gems"
[ "${ALLOW_WRITES:-0}" = "1" ] || exclude="${exclude},writes-data"

mkdir -p out
# A USB reconnect drops the Metro port mapping; restore it every run.
adb -s "${DEVICE}" reverse tcp:8081 tcp:8081 >/dev/null
echo "account=${ACCOUNT} include=${include} exclude=${exclude}"
exec maestro --device "${DEVICE}" test . \
  --include-tags "${include}" \
  --exclude-tags "${exclude}" \
  --format junit --output out/report.xml \
  "$@"
