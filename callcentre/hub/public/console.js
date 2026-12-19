/* Ops Floor: every client agent chat, live. Take over, reply as yourself, leave team notes. */
(() => {
const $ = i => document.getElementById(i);
let tok = sessionStorage.getItem('hub:team'), me = sessionStorage.getItem('hub:who') || '';
const convos = new Map(); let cur = null, es = null;
const CH = { chat: '💬', voice: '🎙', phone: '📞', meeting: '🎥', gchat: '🟩' };
const panes = ['empty', 'view', 'clients', 'scripts', 'meet'];
const show = id => panes.forEach(p => { $(p).hidden = p !== id; });
const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : Math.floor(s / 86400) + 'd'; };
async function api(p, data) {
  const r = await fetch(p, { method: data ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: data ? JSON.stringify(data) : undefined });
  if (r.status === 401) { sessionStorage.removeItem('hub:team'); location.reload(); }
  const j = await r.json(); if (!r.ok) throw new Error(j.error); return j;
}
function renderList() {
  const f = $('filter').value.toLowerCase(), L = $('list'); L.innerHTML = '';
  [...convos.values()].sort((a, b) => (b.needsHuman - a.needsHuman) || b.updated - a.updated)
    .filter(c => !f || (c.client + ' ' + c.visitor).toLowerCase().includes(f)).forEach(c => {
      const d = document.createElement('div'); d.className = 'item' + (c.id === cur ? ' sel' : '') + (c.needsHuman ? ' alert' : '') + (c._fresh ? ' fresh' : ''); c._fresh = false;
      const b = document.createElement('b'); b.textContent = c.client.toUpperCase() + ' · ' + c.visitor;
      const t = document.createElement('span'); t.className = 'tag' + (c.mode === 'human' ? ' human' : ''); t.textContent = (CH[c.channel] || '') + ' ' + (c.mode === 'human' ? 'human' : 'agent') + (c.outcome && c.outcome !== 'open' ? ' · ' + c.outcome : '') + ' · ' + ago(c.updated);
      const s = document.createElement('small'); s.textContent = c.last ? (c.last.role === 'user' ? '› ' : '') + c.last.text : 'no messages';
      d.append(b, t, s); d.onclick = () => openConvo(c.id); L.append(d);
    });
}
function line(m) {
  const d = document.createElement('div'); d.className = 'm ' + m.role;
  const s = document.createElement('small'); s.textContent = (m.role === 'user' ? m.by : m.role === 'assistant' ? m.by + ' (agent)' : m.role === 'human' ? m.by + ' (team)' : m.role === 'note' ? 'note · ' + m.by : '') + ' · ' + new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (m.role !== 'system') d.append(s); d.append(m.text); $('vlog').append(d); $('vlog').scrollTop = 1e9;
}
function modeUI(c) { const h = c.mode === 'human'; $('vMode').textContent = h ? 'human in control' : 'agent in control'; $('vMode').classList.toggle('human', h); $('takeover').hidden = h; $('handback').hidden = !h; }
async function openConvo(id) {
  cur = id; show('view'); renderList();
  const c = await api('/api/t/convo?id=' + encodeURIComponent(id)); const s = convos.get(id);
  $('vTitle').textContent = c.client.toUpperCase() + ' · ' + c.visitor; $('vSub').textContent = 'started ' + new Date(c.created).toLocaleString();
  $('vSub').textContent += ' · ' + (c.channel || 'chat'); $('vNext').value = c.next || ''; $('vSum').textContent = c.summary || '';
  document.querySelectorAll('.outcome [data-o]').forEach(b => b.classList.toggle('on', b.dataset.o === (c.outcome || 'open')));
  $('vlog').innerHTML = ''; c.messages.forEach(line); modeUI(c); if (s) s.needsHuman = c.needsHuman; $('rtext').focus();
}
function stream() {
  es && es.close();
  const up = d => { if (!d.summary) return; const old = convos.get(d.convo) || {}; convos.set(d.convo, { ...d.summary, _fresh: true, needsHuman: d.summary.needsHuman || old.needsHuman }); renderList(); };
  es = hubLive('/api/t', 'token=' + encodeURIComponent(tok), {
    message: d => { up(d); if (d.convo === cur) { $('vtyping').hidden = true; line(d.message); } else if (d.message.role === 'user') ping(); },
    mode: d => { up(d); if (d.convo === cur) modeUI(d.summary); },
    alert: d => { up(d); ping(true); },
    typing: d => { if (d.convo === cur) $('vtyping').hidden = false; },
  }, on => $('live').classList.toggle('on', on));
}
let actx; function ping(loud) { try { actx = actx || new AudioContext(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = loud ? 880 : 560; g.gain.value = .04; o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + (loud ? .35 : .12)); } catch {} if (document.hidden) document.title = '● Ops Floor'; }
document.addEventListener('visibilitychange', () => { if (!document.hidden) document.title = 'Studex Ops Floor · live agent chats'; });

async function boot() {
  $('login').hidden = true; $('app').hidden = false;
  const j = await api('/api/t/convos'); j.convos.forEach(c => convos.set(c.id, c)); renderList(); stream();
  setInterval(renderList, 30000);
  // deep links from the Dark Factory floor: #convo=<id>, #scripts, #meeting
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('convo')) openConvo(h.get('convo')); else if (location.hash === '#scripts') $('tabScripts').click(); else if (location.hash === '#meeting') $('tabMeet').click();
}
$('loginForm').onsubmit = async e => {
  e.preventDefault(); $('loginErr').hidden = true;
  const r = await fetch('/api/t/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: $('key').value, who: $('who').value }) });
  if (!r.ok) { $('loginErr').hidden = false; return; }
  tok = (await r.json()).token; me = $('who').value; sessionStorage.setItem('hub:team', tok); sessionStorage.setItem('hub:who', me); boot();
};
$('filter').oninput = renderList;
$('takeover').onclick = () => api('/api/t/takeover', { id: cur });
$('handback').onclick = () => api('/api/t/handback', { id: cur });
$('reply').onsubmit = async e => { e.preventDefault(); const text = $('rtext').value.trim(); if (!text || !cur) return; $('rtext').value = ''; await api('/api/t/' + $('as').value, { id: cur, text }); };

// clients tab
async function loadClients() {
  const j = await api('/api/t/clients'); $('clist').innerHTML = '';
  j.clients.forEach(c => { const d = document.createElement('div'); d.className = 'crow'; const b = document.createElement('b'); b.textContent = c.company; const s = document.createElement('small'); s.textContent = `${c.slug} · ${c.name || '-'} · agent ${c.agent} · ${location.origin}/c/${c.slug}`; d.append(b, s); $('clist').append(d); });
  $('vaultFiles').textContent = j.vault.length ? j.vault.join(', ') : 'none yet (agents use the built-in fallback facts)';
}
$('tabClients').onclick = () => { show('clients'); loadClients(); };
const back = () => show(cur ? 'view' : 'empty');
$('backChats').onclick = back; document.querySelectorAll('.back').forEach(b => b.onclick = back);

// deal outcome: saved on the conversation, the Obsidian note and the Notion row
document.querySelectorAll('.outcome [data-o]').forEach(b => b.onclick = async () => {
  await api('/api/t/outcome', { id: cur, outcome: b.dataset.o, next: $('vNext').value });
  document.querySelectorAll('.outcome [data-o]').forEach(x => x.classList.toggle('on', x === b));
});

// scripts: per-client page and agent script, stored as the client card in the vault
const F = ['name', 'company', 'agent', 'voice', 'greeting', 'goal', 'sell', 'topics', 'avoid', 'handoff', 'channels'];
async function slugs(sel) { const j = await api('/api/t/clients'); const list = ['studex', ...j.clients.map(c => c.slug).filter(s => s !== 'studex')]; $(sel).innerHTML = ''; list.forEach(s => $(sel).append(new Option(s, s))); }
async function loadScript() { const j = await api('/api/t/script?slug=' + encodeURIComponent($('sSlug').value)); F.forEach(k => { $('s_' + k).value = j.meta[k] || ''; }); $('s_body').value = j.body || ''; $('sOut').textContent = j.file ? 'File: ' + j.file : 'New card, not saved yet'; }
$('tabScripts').onclick = async () => { show('scripts'); await slugs('sSlug'); loadScript(); };
$('sSlug').onchange = loadScript;
$('scriptForm').onsubmit = async e => { e.preventDefault(); const fields = Object.fromEntries(F.map(k => [k, $('s_' + k).value])); try { const j = await api('/api/t/script', { slug: $('sSlug').value, fields, body: $('s_body').value }); $('sOut').textContent = 'Saved to ' + j.file; } catch (err) { $('sOut').textContent = 'Could not save: ' + err.message; } };
$('sPreview').onclick = () => window.open('/c/' + $('sSlug').value, '_blank');
$('sVoice').onclick = async () => { try { const j = await api('/api/t/voicelink?slug=' + encodeURIComponent($('sSlug').value)); $('sOut').textContent = 'Voice link (24 h): ' + (j.url.startsWith('/') ? location.origin : '') + j.url; } catch (err) { $('sOut').textContent = err.message; } };

// meetings
$('tabMeet').onclick = async () => { show('meet'); await slugs('mSlug'); };
$('meetForm').onsubmit = async e => { e.preventDefault(); const o = $('mOut'); o.hidden = false; o.textContent = 'Sending...'; try { const j = await api('/api/t/meeting', { client: $('mSlug').value, url: $('mUrl').value, bot: $('mBot').value }); o.textContent = 'Agent is joining (bot ' + j.bot + ', ' + j.state + '). It appears in Live chats once it speaks.'; } catch (err) { o.textContent = 'Could not send: ' + err.message; } };
$('newClient').onsubmit = async e => {
  e.preventDefault();
  try {
    const r = await api('/api/t/clients', { slug: $('nSlug').value, name: $('nName').value, company: $('nCo').value, agent: $('nAgent').value || 'Studex Agent' });
    const link = `${location.origin}/c/${r.slug}#code=${r.code}`, o = $('newOut'); o.hidden = false;
    o.textContent = `Account ready for ${r.company}. Access code (shown once): ${r.code}. One-tap link: ${link}`;
    e.target.reset(); loadClients();
  } catch (err) { const o = $("newOut"); o.hidden = false; o.textContent = "Could not create: " + err.message; }
};
if (tok) boot().catch(() => {});
})();
