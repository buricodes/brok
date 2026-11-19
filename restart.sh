#!/bin/zsh
# restart backend (+ app with "app" arg). Logs in $BROK_RUN (default scratch dir passed in).
[ -f "$(dirname "$0")/dev.env" ] && source "$(dirname "$0")/dev.env"
R=${BROK_RUN:-/tmp/brok-run}; mkdir -p $R
lsof -ti tcp:8799 -sTCP:LISTEN | xargs kill 2>/dev/null; sleep 0.5
cd "$(dirname "$0")/backend" && : > calls.log && (node $PWD/server.mjs > $R/backend.out 2>&1 &)
if [[ "$1" == app ]]; then pkill -f "brok/shell/node_modules/electron"; sleep 1.5; (BROK_DATA=${BROK_DATA:-$R/brokdata} ../run-dev.sh > $R/app.out 2>&1 &); fi
sleep 1; cat $R/backend.out
