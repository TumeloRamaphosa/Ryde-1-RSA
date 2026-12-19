// End-to-end smoke test for the hub: starts a fake model server and the hub, then walks every channel.
//   node test/smoke.mjs        (no keys, no network)
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const here = path.dirname(new URL(import.meta.url).pathname), hubDir = path.join(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-')), vault = path.join(tmp, 'vault'), archive = path.join(tmp, 'archive');
fs.cpSync(path.join(hubDir, '..', 'vault', 'sales-vault'), vault, { recursive: true });

// fake model: echoes which client persona it got, and answers summaries in the expected format
let lastSystem = '';
const model = http.createServer((req, res) => {
  let b = ''; req.on('data', d => b += d); req.on('end', () => {
    const j = JSON.parse(b), sys = j.messages[0].content; lastSystem = sys;
    const content = sys.startsWith('You summarise') ? 'Summary: Asked about the Team plan.\nOutcome: follow-up\nNext step: Send trial link.' : 'Team is 299 dollars a month. Want a trial?';
    res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
}).listen(0);
await new Promise(r => model.once('listening', r));
const PORT = 4799, base = `http://127.0.0.1:${PORT}`;
const env = { ...process.env, PORT, HOST: '127.0.0.1', DATA_DIR: path.join(tmp, 'data'), VAULT_DIR: vault, ARCHIVE_DIR: archive, HUB_SECRET: 'x'.repeat(32), TEAM_KEY: 'team-key-1234',
  BRIDGE_TOKEN: 'b'.repeat(32), VOICE_TOKEN: 'v'.repeat(32), LITELLM_URL: `http://127.0.0.1:${model.address().port}`, ARCHIVE_IDLE_MIN: '60', NOTION_TOKEN: '', ATTENDEE_URL: '' };
const add = spawn(process.execPath, ['server.js', 'add-client', 'muda', 'Suleiman', 'MUDA', 'Studex Guide'], { cwd: hubDir, env });
let out = ''; add.stdout.on('data', d => out += d); await new Promise(r => add.on('exit', r));
const code = /Access code \(shown once\): (\S+)/.exec(out)[1];
const hub = spawn(process.execPath, ['server.js'], { cwd: hubDir, env, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => hub.stdout.once('data', r));
const call = async (p, data, tok, method) => { const r = await fetch(base + p, { method: method || (data ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: data ? JSON.stringify(data) : undefined }); return { status: r.status, j: await r.json().catch(() => null) }; };
const wait = ms => new Promise(r => setTimeout(r, ms));
try {
  // web chat
  const login = await call('/api/c/login', { client: 'muda', code });
  assert.equal(login.status, 200); const ctok = login.j.token;
  const sent = await call('/api/c/send', { text: 'How much is the Team plan?', visitor: 'Suleiman' }, ctok);
  await wait(300);
  const team = (await call('/api/t/login', { key: 'team-key-1234', who: 'Tumelo' })).j.token;
  let convo = (await call('/api/t/convo?id=' + sent.j.convo, null, team)).j;
  assert.equal(convo.messages.at(-1).role, 'assistant'); assert.match(lastSystem, /MUDA/);
  console.log('ok  web chat answered with the MUDA persona');

  // script designer writes the client card and the persona picks it up
  const sc = await call('/api/t/script', { slug: 'muda', fields: { goal: 'Book a 5-day trial', sell: 'Team plan', avoid: 'other clients' } }, team);
  assert.equal(sc.status, 200); assert.equal(sc.j.meta.goal, 'Book a 5-day trial');
  await call('/api/c/send', { text: 'What would you do for us?', convo: sent.j.convo }, ctok); await wait(300);
  assert.match(lastSystem, /Book a 5-day trial/); assert.match(lastSystem, /Never talk about: other clients/);
  console.log('ok  script designer saved the card and the agent uses it');

  // phone bridge: agent answers, then a human takes over and the caller hears them
  const B = 'b'.repeat(32);
  assert.equal((await call('/api/bridge/turn', { call_ref: 'CA1', from: '+27820000000', text: 'hi' })).status, 401);
  let t1 = await call('/api/bridge/turn', { call_ref: 'CA1', from: '+27820000000', text: 'Hello, what do you sell?' }, B);
  assert.ok(t1.j.reply);
  const list = (await call('/api/t/convos', null, team)).j.convos; const phone = list.find(c => c.channel === 'phone');
  assert.ok(phone); await call('/api/t/say', { id: phone.id, text: 'Hi, Tumelo here.' }, team);
  t1 = await call('/api/bridge/turn', { call_ref: 'CA1', text: 'Great' }, B);
  assert.equal(t1.j.reply, 'Hi, Tumelo here.');
  t1 = await call('/api/bridge/turn', { call_ref: 'CA1', text: '' }, B); assert.ok(t1.j.waiting);
  await call('/api/bridge/end', { call_ref: 'CA1' }, B);
  console.log('ok  phone bridge: agent reply, human takeover reaches the caller, call ends');

  // OpenAI-compatible endpoint for voice engines and meeting bots
  const V = 'v'.repeat(32);
  const oa = await fetch(base + '/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + V, 'x-call-ref': 'meet-1', 'x-channel': 'meeting' }, body: JSON.stringify({ model: 'client:muda', messages: [{ role: 'system', content: 'ignored' }, { role: 'user', content: 'Can your agents join our partner calls?' }] }) }).then(r => r.json());
  assert.ok(oa.choices[0].message.content); assert.match(lastSystem, /video meeting/);
  const st = await fetch(base + '/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + V }, body: JSON.stringify({ model: 'client:muda', stream: true, user: 'pipecat-1', messages: [{ role: 'user', content: 'hello' }] }) }).then(r => r.text());
  assert.match(st, /data: \[DONE\]/);
  console.log('ok  /v1/chat/completions (plain and streaming), meeting persona');

  // voice page link
  const link = (await call('/api/t/voicelink?slug=muda', null, team)).j.url; const vt = new URL('http://x' + link).searchParams.get('t');
  const vturn = await call('/api/v/turn', { t: vt, text: 'Tell me about the trial' }); assert.ok(vturn.j.reply);
  assert.equal((await call('/api/v/turn', { t: 'bad.token', text: 'x' })).status, 401);
  console.log('ok  voice page turn with a signed link');

  // outcome -> archive to Obsidian Markdown
  const o = await call('/api/t/outcome', { id: sent.j.convo, outcome: 'won', next: 'Kick off trial Monday' }, team); assert.equal(o.status, 200);
  await wait(300);
  const files = fs.readdirSync(path.join(archive, 'muda')); assert.ok(files.length >= 1);
  const md = fs.readFileSync(path.join(archive, 'muda', files.find(f => f.includes(sent.j.convo))), 'utf8');
  assert.match(md, /outcome: won/); assert.match(md, /Kick off trial Monday/); assert.doesNotMatch(md, /role: note/);
  await call('/api/t/whisper', { id: sent.j.convo, text: 'internal: margin is thin' }, team);
  await call('/api/t/archive', { id: sent.j.convo }, team);
  assert.doesNotMatch(fs.readFileSync(path.join(archive, 'muda', files.find(f => f.includes(sent.j.convo))), 'utf8'), /margin is thin/);
  console.log('ok  outcome saved, conversation archived to Markdown, team notes kept out');

  // company brain: client-safe departments load, finance never does
  const cl = (await call('/api/t/clients', null, team)).j;
  assert.ok(cl.vault.some(v => v.startsWith('brain/departments/sales/')), 'sales jobs load');
  assert.ok(cl.vault.some(v => v === 'brain/company/offer.md'), 'company notes load');
  assert.ok(!cl.vault.some(v => /finance|back-office|_templates/.test(v)), 'finance and back office never load');
  console.log('ok  company brain: sales, deals, customer jobs load; finance stays out');

  // Dark Factory floor feed
  const fl = (await call('/api/t/floor', null, team)).j;
  assert.ok(fl.workers.length >= 2); assert.ok(fl.workers.every(w => ['working', 'idle', 'blocked_on_you', 'human'].includes(w.state)));
  assert.equal(fl.counters.wonToday, 1); assert.equal((await call('/api/t/floor')).status, 401);
  console.log('ok  Dark Factory floor feed');

  const h = (await call('/health')).j; assert.equal(h.phone, true); assert.equal(h.voice, true);
  console.log('ok  health');
  console.log('\nall smoke checks passed');
} finally { hub.kill(); model.close(); }
