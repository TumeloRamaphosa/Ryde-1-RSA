#!/bin/bash
cd "$(dirname "$0")"
set -a; . ./litellm.env; set +a
export CONFIG_FILE_PATH="$PWD/config.yaml"
exec ~/.local/share/uv/tools/litellm/bin/python -m uvicorn litellm.proxy.proxy_server:app --host 127.0.0.1 --port 4010
