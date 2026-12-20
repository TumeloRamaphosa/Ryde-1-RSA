#!/bin/sh
# Start the call-centre hub at Robuska's house. Keys live in ~/.studex/call-centre/hub.env (chmod 600), never in git.
set -e
ENV="$HOME/.studex/call-centre/hub.env"
[ -f "$ENV" ] || { echo "missing $ENV (copy hub/.env.example there and fill it)"; exit 1; }
set -a; . "$ENV"; set +a
cd "$(dirname "$0")/../../hub"
export DATA_DIR="${DATA_DIR:-$HOME/.studex/call-centre/data}"
exec node server.js
