#!/bin/bash
# Studex Studio control: ./studio.sh start|stop|status   (all services localhost-only)
S=~/studex-studio
start() {
  pgrep -f "port 4010" >/dev/null || (cd $S/litellm && nohup ./start.sh > litellm.log 2>&1 & echo $! > $S/litellm/litellm.pid)
  curl -s -o /dev/null -m 2 http://localhost:4300 || (cd $S/doop && nohup bun run dev > dev.log 2>&1 & echo $! > $S/doop/dev.pid)
  curl -s -o /dev/null -m 2 http://127.0.0.1:4500 || (cd $S/open-higgsfield && nohup pnpm exec next dev -H 127.0.0.1 -p 4500 > dev.log 2>&1 & echo $! > $S/open-higgsfield/dev.pid)
}
stop() {
  pkill -f "uvicorn litellm.proxy.proxy_server:app --host 127.0.0.1 --port 4010"
  pkill -f "$S/doop" ; for p in 4300 4400; do lsof -ti tcp:$p -sTCP:LISTEN | xargs kill 2>/dev/null; done
  lsof -ti tcp:4500 -sTCP:LISTEN | xargs kill 2>/dev/null; pkill -f "$S/open-higgsfield"
}
status() {
  for x in "LiteLLM http://127.0.0.1:4010/health/liveliness" "Doop https://${STUDIO_TAILNET_HOST:?set STUDIO_TAILNET_HOST to the tailnet name}:4300" "Doop-API http://127.0.0.1:4400/api/health" "OpenHiggsfield http://127.0.0.1:4500"; do
    set -- $x; printf "%-15s %s  %s\n" $1 "$(curl -s -o /dev/null -w '%{http_code}' -m 5 $2)" $2; done
  df -h ~ | awk 'NR==2{print "disk free:",$4}'
}
case "$1" in start) start; sleep 20; status;; stop) stop; status;; status|"") status;; esac
