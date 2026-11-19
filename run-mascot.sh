#!/bin/zsh
cd "$(dirname "$0")"
export SAND_BACKEND_URL=http://127.0.0.1:8799
exec ./shell/node_modules/.bin/electron mascot "$@"
