#!/bin/sh
# A script error can leave the process exit code at zero. Require the final
# success marker as well as a clean run, including engine shutdown.
set -eu
cd "$(dirname "$0")/.."
log=$(mktemp)
trap 'rm -f -- "$log"' EXIT
status=0
godot --headless --path . --script check.gd >"$log" 2>&1 || status=$?
cat "$log"
test "$status" = 0
grep -q '^Study checks passed:' "$log"
if grep -Eq 'SCRIPT ERROR|^ERROR:|were leaked' "$log"; then exit 1; fi
