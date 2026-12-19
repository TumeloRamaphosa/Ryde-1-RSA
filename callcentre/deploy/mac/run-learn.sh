#!/bin/sh
# Nightly: compile conversations into client memory + lessons, then let the vault sync push them.
set -e
set -a; . "$HOME/.studex/call-centre/hub.env"; set +a
cd "$(dirname "$0")/../../learn"
exec node learn.mjs --days 30
