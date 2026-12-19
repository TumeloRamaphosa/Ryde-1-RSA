/* The Dark Factory floor: the call centre drawn as a pixel factory. One worker per live conversation, standing in
   the room for its channel. Original art (drawn with rectangles, no sprites). Data: /api/t/floor + the live feed. */
(() => {
const $ = i => document.getElementById(i);
const tok = sessionStorage.getItem('hub:team');
if (!tok) { $('gate').hidden = false; return; }
const cv = $('floor'), g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
const ROOMS = [
  { id: 'chat', label: 'CHAT DESK', x: 20, y: 20, w: 300, h: 240, c: '#e8a63a' },
  { id: 'voice', label: 'VOICE BOOTHS', x: 340, y: 20, w: 280, h: 240, c: '#3fb6a8' },
  { id: 'phone', label: 'PHONE LINES', x: 640, y: 20, w: 300, h: 240, c: '#e0574a' },
  { id: 'meeting', label: 'MEETING ROOM', x: 20, y: 290, w: 300, h: 250, c: '#a98cf0' },
  { id: 'gchat', label: 'GOOGLE CHAT', x: 340, y: 290, w: 280, h: 250, c: '#6fd36a' },
  { id: 'scribe', label: 'SCRIBE BAY', x: 640, y: 290, w: 300, h: 250, c: '#ffd27a' },
];
const DOT = { working: '#6fd36a', idle: '#8f8065', blocked_on_you: '#e0574a', human: '#e8a63a' };
let workers = [], hit = [], t = 0;
const ticker = [];
function tick(text) { ticker.unshift({ at: new Date(), text }); ticker.length = Math.min(ticker.length, 6); $('ticker').innerHTML = ''; for (const e of ticker) { const d = document.createElement('div'); const s = document.createElement('small'); s.textContent = '[' + e.at.toTimeString().slice(0, 5) + ']'; d.append(s, e.text); $('ticker').append(d); } }

async function load() {
  const r = await fetch('/api/t/floor', { headers: { Authorization: 'Bearer ' + tok } });
  if (r.status === 401) { sessionStorage.removeItem('hub:team'); $('gate').hidden = false; return; }
  const j = await r.json(); workers = j.workers;
  $('cLive').textContent = j.counters.live; $('cNeed').textContent = j.counters.needYou; $('cHuman').textContent = j.counters.humans;
  $('cWon').textContent = j.counters.wonToday; $('cFollow').textContent = j.counters.followUps;
}

function px(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
function room(r) {
  px(r.x, r.y, r.w, r.h, '#120e08');
  for (let yy = r.y + 8; yy < r.y + r.h; yy += 16) for (let xx = r.x + 8; xx < r.x + r.w; xx += 16) px(xx, yy, 1, 1, '#2a2112'); // floor grid
  g.strokeStyle = r.c; g.globalAlpha = .75; g.lineWidth = 2; g.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2); g.globalAlpha = 1;
  g.fillStyle = r.c; g.font = 'bold 14px "JetBrains Mono", monospace'; g.fillText(r.label, r.x + 10, r.y + 20);
}
const S = 2; // pixel scale for the people and desks
function desk(x, y) { const P = (dx, dy, w, h, c) => px(x + dx * S, y + dy * S, w * S, h * S, c); P(-14, 4, 28, 9, '#3a2c16'); P(-14, 4, 28, 1, '#5a4318'); P(-6, -3, 12, 7, '#1b2a2a'); P(-5, -2, 10, 5, (t >> 4) % 2 ? '#3fb6a8' : '#2c8c80'); }
function worker(w, x, y) {
  const bob = w.state === 'working' ? Math.round(Math.sin(t / 6 + x) * 1.2) : 0;
  const P = (dx, dy, ww, hh, c) => px(x + dx * S, y + (dy + bob) * S, ww * S, hh * S, c);
  P(-4, -6, 8, 3, w.state === 'human' ? '#ffd27a' : '#e8a63a');                  // hard hat (gold when a person has the line)
  P(-3, -3, 6, 5, '#c98b5a');                                                        // face
  P(-2, -1, 1, 1, '#1a120a'); P(1, -1, 1, 1, '#1a120a');                             // eyes
  P(-4, 2, 8, 7, w.state === 'human' ? '#7a5a1a' : '#4a3a7a');                      // body
  if (w.state === 'human') { P(-4, -9, 2, 3, '#ffd27a'); P(-1, -10, 2, 4, '#ffd27a'); P(2, -9, 2, 3, '#ffd27a'); } // crown
  desk(x, y + 14);
  const pulse = w.state === 'blocked_on_you' ? (Math.sin(t / 4) > 0 ? 1 : .35) : 1;
  g.globalAlpha = pulse; px(x + 12, y - 14, 7, 7, DOT[w.state] || DOT.idle); g.globalAlpha = 1;
  g.fillStyle = '#e8d6b0'; g.font = 'bold 10px "JetBrains Mono", monospace'; g.textAlign = 'center';
  g.fillText(w.client.toUpperCase().slice(0, 12), x, y + 50);
  g.fillStyle = '#a8946c'; g.font = '10px "JetBrains Mono", monospace'; g.fillText(String(w.visitor).slice(0, 13), x, y + 62);
  if (w.outcome === 'won') { g.fillStyle = '#6fd36a'; g.fillText('WON', x, y - 22); }
  g.textAlign = 'left';
  hit.push({ x: x - 40, y: y - 24, w: 80, h: 90, id: w.id });
}
function draw() {
  t++; hit = [];
  px(0, 0, cv.width, cv.height, '#0b0906');
  ROOMS.forEach(room);
  const by = {}; for (const w of workers) (by[w.room] ||= []).push(w);
  for (const r of ROOMS) {
    const list = r.id === 'scribe' ? workers.filter(w => w.outcome !== 'open').slice(0, 6).map(w => ({ ...w, state: 'idle' })) : (by[r.id] || []);
    list.slice(0, 6).forEach((w, i) => worker(w, r.x + 55 + (i % 3) * 95, r.y + 70 + Math.floor(i / 3) * 100));
    if (!list.length) { g.fillStyle = '#4a3c22'; g.font = '11px "JetBrains Mono", monospace'; g.fillText(r.id === 'scribe' ? 'NOTES FILE HERE WHEN A DEAL MOVES' : 'NO ONE ON THIS LINE', r.x + 10, r.y + r.h - 14); }
    if (list.length > 6) { g.fillStyle = r.c; g.fillText('+' + (list.length - 6) + ' MORE', r.x + r.w - 80, r.y + 20); }
  }
  requestAnimationFrame(draw);
}
cv.addEventListener('click', e => {
  const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) * cv.width / b.width, y = (e.clientY - b.top) * cv.height / b.height;
  const h = hit.find(h => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
  if (h) location.href = '/console#convo=' + encodeURIComponent(h.id);
});

load().then(() => { draw(); tick('FLOOR ONLINE · ' + workers.length + ' ON THE FLOOR'); });
setInterval(load, 15000);
let pending = null; const soon = () => { clearTimeout(pending); pending = setTimeout(load, 400); };
hubLive('/api/t', 'token=' + encodeURIComponent(tok), {
  message: d => { soon(); if (d.message && d.message.role === 'user' && d.summary) tick(d.summary.client.toUpperCase() + ' · ' + d.summary.visitor + ' → ' + (d.summary.channel || 'chat')); if (d.message && d.message.role === 'human') tick(d.message.by + ' TOOK THE LINE · ' + (d.summary ? d.summary.client.toUpperCase() : '')); },
  mode: d => { soon(); if (d.summary && d.summary.outcome && d.summary.outcome !== 'open') tick(d.summary.client.toUpperCase() + ' · ' + d.summary.outcome.toUpperCase() + ' → SCRIBE BAY'); },
  alert: d => { soon(); tick('BLOCKED ON YOU · ' + (d.summary ? d.summary.client.toUpperCase() + ' · ' + d.summary.visitor : '') + ' ASKED FOR A PERSON'); },
}, on => { $('sub').textContent = on ? 'LIVE · AGENTS CONNECTED' : 'RECONNECTING...'; $('sub').classList.toggle('live', on); });
})();
