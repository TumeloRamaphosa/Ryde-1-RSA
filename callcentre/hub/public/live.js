/* One live feed for both builds. Cloudflare (edge/) serves WebSockets at .../ws and sends {ev, ...data};
   the Node hub (hub/) serves Server-Sent Events at .../stream. Try the socket first, fall back to SSE. */
window.hubLive = function (base, query, on, onState) {
  let closed = false, es = null, ws = null, tries = 0;
  const fire = (ev, data) => on[ev] && on[ev](data);
  function sse() {
    es = new EventSource(base + '/stream?' + query);
    es.onopen = () => onState && onState(true); es.onerror = () => onState && onState(false);
    for (const ev of Object.keys(on)) es.addEventListener(ev, e => fire(ev, JSON.parse(e.data)));
  }
  function sock() {
    let opened = false;
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + base + '/ws?' + query);
    const giveUp = setTimeout(() => { if (!opened) { ws.close(); sse(); } }, 2500);
    ws.onopen = () => { opened = true; tries = 0; clearTimeout(giveUp); onState && onState(true); };
    ws.onmessage = e => { try { const d = JSON.parse(e.data); if (d.ev && d.ev !== 'pong') fire(d.ev, d); } catch {} };
    ws.onclose = () => { clearTimeout(giveUp); onState && onState(false); if (closed) return; if (!opened) return sse(); setTimeout(sock, Math.min(15000, 1000 * 2 ** tries++)); };
    const ping = setInterval(() => { if (ws.readyState === 1) ws.send('ping'); else if (ws.readyState > 1) clearInterval(ping); }, 25000);
  }
  sock();
  return { close() { closed = true; es && es.close(); ws && ws.close(); } };
};
