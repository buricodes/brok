#!/bin/zsh
set -e
root="$(cd "$(dirname "$0")" && pwd)"
plist="$HOME/Library/LaunchAgents/local.brok.backend.plist"
app=""; [[ -f "$plist" ]] && app="$(/usr/libexec/PlistBuddy -c 'Print :WorkingDirectory' "$plist" 2>/dev/null || true)"
[[ -n "$app" ]] || app="$HOME/Applications/Brok.app/Contents/Resources/backend"
if [[ ! -d "$app" ]]; then echo "installed app backend not found at: $app" >&2; exit 1; fi
(cd "$root" && node tools/window/build.mjs) || { echo "the new window could not be built, nothing was changed" >&2; exit 1; }
changed=0
deps=0
cmp -s "$root/backend/package-lock.json" "$app/package-lock.json" || deps=1
skip=(--exclude node_modules --exclude version.json --exclude install.sh --exclude '*.log' --exclude .DS_Store --exclude probe.mjs --exclude schema.mjs)
[[ -d "$app/compat" ]] || skip+=(--exclude compat)
while IFS= read -r line; do echo "synced $line"; changed=$((changed+1)); done < <(rsync -rcL --delete "${skip[@]}" --out-format='%o %n' "$root/backend/" "$app/" | grep -v '/$')
cmp -s "$root/install.sh" "$app/install.sh" || { cp "$root/install.sh" "$app/install.sh"; changed=$((changed+1)); }
ver=$(node -p "require('$root/package.json').version" 2>/dev/null || echo 0.0.0)
if [[ "$(cat "$app/version.json" 2>/dev/null)" != "{\"version\":\"$ver\"}" ]]; then printf '{"version":"%s"}' "$ver" > "$app/version.json"; changed=$((changed+1)); fi
echo "synced $changed file(s) into installed app"
if (( deps )); then (cd "$app" && npm install --omit=dev --no-audit --no-fund --silent) && echo "installed backend dependencies"; fi
launchctl kickstart -k "gui/$(id -u)/local.brok.backend" >/dev/null 2>&1 || true
sleep 2
key="$(cat "$HOME/Library/Application Support/Brok/window.key" 2>/dev/null || true)"
code=$(curl -s -o /dev/null -w "%{http_code}" -H @<(printf 'x-brok-key: %s' "$key") http://127.0.0.1:8799/brok/status || echo 000)
echo "backend restarted: HTTP $code"
