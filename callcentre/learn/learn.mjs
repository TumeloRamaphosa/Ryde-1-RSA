#!/usr/bin/env node
// Nightly learning loop (the LLM wiki / second brain for the call centre).
// Reads the conversation notes the hub archived to Obsidian and writes back two kinds of page:
//   1. <CARDS_DIR>/<client>-memory.md  what the agents remember about each client (loaded only in that client's room)
//   2. <VAULT_DIR>/03-Agent-Playbook/lessons-learned.md  anonymous lessons from won and lost deals, for every agent
// Lessons start as a draft (no agent-brain tag) so a person reviews them in Obsidian first.
// Set LEARN_PUBLISH=1 to tag them agent-brain straight away.
//   VAULT_DIR=... ARCHIVE_DIR=... LITELLM_URL=... node learn.mjs [--days 30] [--dry]
import fs from 'node:fs';
import path from 'node:path';

const VAULT = process.env.VAULT_DIR || './vault';
const ARCHIVE = process.env.ARCHIVE_DIR || path.join(VAULT, 'Conversations');
const CARDS = process.env.CARDS_DIR || path.join(VAULT, '05-Clients');
const args = process.argv.slice(2), DRY = args.includes('--dry');
const DAYS = +(args[args.indexOf('--days') + 1] || 30) || 30;

function front(txt) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(txt); if (!m) return { meta: {}, body: txt };
  const meta = {}; for (const line of m[1].split('\n')) { const k = /^(\w[\w-]*):\s*(.*)$/.exec(line); if (k) meta[k[1]] = k[2].trim().replace(/^"|"$/g, ''); }
  return { meta, body: txt.slice(m[0].length) };
}
async function llm(system, user) {
  const msgs = [{ role: 'system', content: system }, { role: 'user', content: user }];
  if (process.env.LITELLM_URL) {
    const r = await fetch(process.env.LITELLM_URL.replace(/\/$/, '') + '/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(process.env.LITELLM_KEY ? { Authorization: 'Bearer ' + process.env.LITELLM_KEY } : {}) }, body: JSON.stringify({ model: process.env.LITELLM_MODEL || 'studex-chat', messages: msgs, temperature: 0.2, max_tokens: 900 }) });
    if (r.ok) return (await r.json()).choices[0].message.content;
    console.error('litellm', r.status);
  }
  if (process.env.OLLAMA_API_KEY) {
    const r = await fetch('https://ollama.com/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.OLLAMA_API_KEY }, body: JSON.stringify({ model: process.env.OLLAMA_MODEL || 'gemma4:31b', stream: false, messages: msgs }) });
    if (r.ok) return (await r.json()).message.content;
    console.error('ollama', r.status);
  }
  throw new Error('no brain: set LITELLM_URL or OLLAMA_API_KEY');
}
const strip = s => String(s || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
const today = new Date().toISOString().slice(0, 10), since = Date.now() - DAYS * 864e5;

// gather conversations per client
const byClient = {};
for (const client of fs.existsSync(ARCHIVE) ? fs.readdirSync(ARCHIVE) : []) {
  const dir = path.join(ARCHIVE, client); if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort()) {
    const { meta, body } = front(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (Date.parse(meta.updated || 0) < since) continue;
    (byClient[client] ||= []).push({ file: f, meta, body: body.slice(0, 6000) });
  }
}
if (!Object.keys(byClient).length) { console.log('No conversations in', ARCHIVE); process.exit(0); }

// 1. per-client memory
for (const [client, list] of Object.entries(byClient)) {
  const text = list.slice(-12).map(c => `### ${c.file} (outcome: ${c.meta.outcome || 'open'}, channel: ${c.meta.channel || 'chat'})\n${c.body}`).join('\n\n').slice(-24000);
  const out = strip(await llm(
    'You keep a sales agent\'s memory of ONE client. From these conversations write short Markdown sections: "Who they are", "What they want", "Objections raised", "What we promised", "Open questions", "Best next step". Facts from the conversations only, no guesses. Max 300 words. Never include passwords, card numbers, ID numbers or keys even if they appear.',
    text));
  const file = path.join(CARDS, `${client}-memory.md`);
  const page = `---\ntype: client-memory\nscope: CLIENT-FACING\nclient: "${client}"\nupdated: ${today}\nsources: ${list.length}\n---\n# What the agents remember about ${client}\n\n${out}\n`;
  if (DRY) console.log('---', file, '\n' + page); else { fs.mkdirSync(CARDS, { recursive: true }); fs.writeFileSync(file, page); console.log('wrote', file); }
}

// 2. anonymous lessons from closed deals
const closed = Object.values(byClient).flat().filter(c => /won|lost/.test(c.meta.outcome || ''));
if (closed.length) {
  const text = closed.slice(-20).map(c => `### outcome: ${c.meta.outcome}\n${c.body}`).join('\n\n').slice(-30000);
  const out = strip(await llm(
    'You coach a team of AI sales agents. From these won and lost conversations, write lessons that help close more deals: "What worked" (bullets), "What lost deals" (bullets), "Lines to reuse" (short quotes the agent said that moved things forward), "Try next" (bullets). Do NOT name any client, person or company. Max 300 words.',
    text));
  const publish = process.env.LEARN_PUBLISH === '1';
  const file = path.join(VAULT, '03-Agent-Playbook', 'lessons-learned.md');
  const page = `---\ntype: playbook\nscope: CLIENT-FACING\ntags: [${publish ? 'agent-brain, ' : ''}lessons]\nstatus: ${publish ? 'live' : 'draft - add agent-brain to tags once reviewed'}\nupdated: ${today}\nsources: ${closed.length}\n---\n# Lessons learned from closed deals\n\n${out}\n`;
  if (DRY) console.log('---', file, '\n' + page); else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, page); console.log('wrote', file); }
}
