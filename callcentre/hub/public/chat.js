/* Client chat: one private agent per client company. Voice in/out is the browser's own (free). */
(() => {
const $ = i => document.getElementById(i);
const slug = location.pathname.split('/')[2];
const K = 'studex-hub:' + slug, store = JSON.parse(localStorage.getItem(K) || '{}');
const save = () => localStorage.setItem(K, JSON.stringify(store));
let es = null, seen = 0, lastAt = 0;

async function api(path, data) {
  const r = await fetch(path, { method: data ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(store.token ? { Authorization: 'Bearer ' + store.token } : {}) }, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json().catch(() => ({})); if (r.status === 401 && path !== '/api/c/login') { delete store.token; save(); gate(); } if (!r.ok) throw Object.assign(new Error(j.error || r.status), { status: r.status }); return j;
}
function head(info) { $('agent').textContent = info.agent || 'Studex Agent'; $('for').textContent = 'Private channel · ' + (info.company || ''); document.title = (info.agent || 'Agent') + ' · ' + (info.company || 'Studex'); }
function gate() { $('chat').hidden = true; $('gate').hidden = false; $('code').focus(); }
function setMode(m) { const p = $('mode'); p.textContent = m === 'human' ? 'team member here' : 'agent'; p.classList.toggle('human', m === 'human'); }

function add(m) {
  if (m.role === 'note') return;
  const d = document.createElement('div'); d.className = 'm ' + m.role;
  if (m.role !== 'system') { const s = document.createElement('small'); s.textContent = m.role === 'user' ? 'You' : m.role === 'human' ? m.by + ' · Studex team' : $('agent').textContent; d.append(s); }
  d.append(m.text); $('log').append(d); $('log').scrollTop = 1e9;
  if ((m.role === 'assistant' || m.role === 'human') && $('speak').checked && seen++ >= 0 && window.speechSynthesis && document.visibilityState === 'visible') speak(m.text);
}
function speak(t) { const s = speechSynthesis; s.cancel(); const u = new SpeechSynthesisUtterance(t); const v = s.getVoices().filter(x => /^en/i.test(x.lang)); u.voice = v.find(x => /en-ZA/i.test(x.lang)) || v.find(x => /natural|neural|online/i.test(x.name)) || v[0] || null; s.speak(u); }

function listen() {
  if (es) es.close(); if (!store.convo) return;
  const fresh = m => { if (m.role === 'user' || m.at <= lastAt) return; lastAt = m.at; $('typing').hidden = true; add(m); };
  es = hubLive('/api/c', 'convo=' + encodeURIComponent(store.convo) + '&token=' + encodeURIComponent(store.token), {
    sync: d => { d.messages.forEach(fresh); setMode(d.mode); },
    message: d => fresh(d.message),
    typing: () => { $('typing').hidden = false; },
    mode: d => setMode(d.mode),
  });
}
async function open() {
  $('gate').hidden = true; $('chat').hidden = false;
  if (store.convo) { try { const h = await api('/api/c/history?convo=' + encodeURIComponent(store.convo)); seen = -1e9; h.messages.forEach(m => { add(m); lastAt = Math.max(lastAt, m.at); }); seen = 0; setMode(h.mode); listen(); } catch { delete store.convo; save(); } }
  if (!store.convo) add({ role: 'assistant', text: `Hi${store.name ? ' ' + store.name.split(' ')[0] : ''}. I'm your private agent. Ask me about your plan, your trial, or what I can take off your plate. Type, or tap the mic and talk.` });
  $('text').focus();
}

$('gateForm').onsubmit = async e => {
  e.preventDefault(); $('gateErr').hidden = true;
  try { const r = await api('/api/c/login', { client: slug, code: $('code').value }); Object.assign(store, r); save(); head(r); open(); }
  catch { $('gateErr').hidden = false; }
};
$('say').onsubmit = async e => {
  e.preventDefault(); const text = $('text').value.trim(); if (!text) return; $('text').value = '';
  add({ role: 'user', text });
  try {
    const r = await api('/api/c/send', { text, convo: store.convo, visitor: store.name || 'Guest' });
    if (r.convo !== store.convo) { store.convo = r.convo; save(); listen(); }
  } catch (err) { add({ role: 'system', text: err.status === 429 ? 'Easy, replicant. Give it a minute.' : 'Signal lost. Try again in a moment.' }); }
};
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!SR) $('mic').hidden = true; else {
  const rec = new SR(); rec.lang = 'en-ZA'; rec.interimResults = false;
  rec.onresult = e => { $('text').value = e.results[0][0].transcript; $('say').requestSubmit(); };
  rec.onend = () => $('mic').classList.remove('on');
  $('mic').onclick = () => { speechSynthesis && speechSynthesis.cancel(); $('mic').classList.add('on'); try { rec.start(); } catch {} };
}

// One-tap links: /c/<slug>#code=XXXX-XXXX (the hash never reaches any server log)
const hash = new URLSearchParams(location.hash.slice(1)).get('code');
if (hash) { $('code').value = hash; history.replaceState(null, '', location.pathname); }
fetch('/api/c/info?client=' + encodeURIComponent(slug)).then(r => r.ok ? r.json() : null).then(info => {
  if (!info) { $('gate').hidden = false; $('gate').innerHTML = '<h1>Link not active</h1><p>Ask the person who sent it for a fresh one.</p>'; return; }
  head(info); store.name = store.name || info.name;
  if (store.token) open(); else if (hash) $('gateForm').requestSubmit(); else gate();
});
})();
