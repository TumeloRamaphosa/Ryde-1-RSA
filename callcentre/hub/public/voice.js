/* Voice page: live talk with the client's agent using the browser's own speech (free).
   Used three ways: a link you send a caller, the Ops Floor "Voice link", and meeting bots (Attendee loads this page
   inside Google Meet / Zoom, grants the mic, and plays what it says). mode=meeting starts listening with no click.
   Barge-in: when the caller starts talking the agent stops speaking. */
(() => {
const $ = i => document.getElementById(i), q = new URLSearchParams(location.search);
const t = q.get('t'), mode = q.get('mode') || 'voice';
let busy = false, speaking = false, rec = null, waitTimer = null;
const setState = (s, label) => { $('orb').className = 'orb ' + s; $('state').textContent = label; };
async function turn(text) {
  const r = await fetch('/api/v/turn', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t, text, mode }) });
  if (r.status === 401) { setState('', 'This link has expired. Ask for a new one.'); throw new Error('expired'); }
  return r.json();
}
function say(text) {
  return new Promise(done => {
    if (!text) return done();
    $('said').textContent = text; const s = speechSynthesis; s.cancel();
    const u = new SpeechSynthesisUtterance(text), v = s.getVoices().filter(x => /^en/i.test(x.lang));
    u.voice = v.find(x => /en-ZA/i.test(x.lang)) || v.find(x => /natural|neural|online/i.test(x.name)) || v[0] || null;
    u.onstart = () => { speaking = true; setState('speaking', 'Speaking'); };
    u.onend = u.onerror = () => { speaking = false; setState('listening', 'Listening'); done(); };
    s.speak(u);
  });
}
async function handle(text) {
  if (busy) return; busy = true; clearTimeout(waitTimer); setState('thinking', 'Thinking');
  try {
    const j = await turn(text);
    if (j.agent) $('agent').textContent = j.agent;
    if (j.reply) await say(j.reply); else setState('listening', j.mode === 'human' ? 'A teammate is with you' : 'Listening');
    if (j.waiting) waitTimer = setTimeout(() => handle(''), 3000); // a person has the call: fetch what they type
  } catch {} finally { busy = false; }
}
function start() {
  $('go').hidden = true;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { setState('', 'This browser cannot listen. Use Chrome, or the chat page.'); return; }
  rec = new SR(); rec.lang = 'en-ZA'; rec.continuous = true; rec.interimResults = true;
  rec.onresult = e => {
    const r = e.results[e.results.length - 1];
    if (speaking) { speechSynthesis.cancel(); speaking = false; } // barge-in
    if (r.isFinal && r[0].transcript.trim()) handle(r[0].transcript.trim());
  };
  rec.onend = () => { try { rec.start(); } catch {} }; // keep listening for the whole call
  try { rec.start(); } catch {}
  setState('listening', 'Listening');
  turn('').then(j => { if (j.agent) $('agent').textContent = j.agent; return say(j.greeting || (mode === 'meeting' ? `Hi everyone, I'm ${j.agent || 'the Studex agent'}. Ask me anything.` : `Hi, I'm ${j.agent || 'your Studex agent'}. How can I help?`)); }).catch(() => {});
}
if (!t) { setState('', 'This link is missing its key.'); $('go').hidden = true; return; }
$('go').onclick = start;
if (mode === 'meeting') start();
})();
