#!/bin/zsh
# Launch the app under stock Electron against the local backend.
cd "$(dirname "$0")/shell"
export SAND_ISOLATED_DEPLOYMENT=1 SAND_BACKEND_URL=http://127.0.0.1:8799 SAND_CURSOR_WEBSITE_URL=http://127.0.0.1:8799 SAND_DISABLE_TELEMETRY=1
export SAND_USER_DATA_DIR="${BROK_DATA:-$HOME/Library/Application Support/Brok}"
exec ./node_modules/.bin/electron app --inspect=9334 --remote-debugging-port=9333 "$@"
