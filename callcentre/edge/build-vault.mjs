// Bundle the Obsidian sales vault into src/vault.json so the Worker can read it.
//   node build-vault.mjs /path/to/10-Sales-Vault     (default: ../vault/sales-vault)
// Only notes tagged agent-brain go in. Client cards (05-Clients/<slug>.md) go in as private per-client cards.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const VAULT = path.resolve(process.argv[2] || path.join(here, '..', 'vault', 'sales-vault'));
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const p = path.join(d, e.name); e.isDirectory() ? walk(p, o) : e.name.endsWith('.md') && o.push(p); } return o; };
function front(t) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(t); if (!m) return { meta: {}, body: t };
  const meta = {}; let last = null;
  for (const l of m[1].split('\n')) { const k = /^(\w[\w-]*):\s*(.*)$/.exec(l), li = /^\s+-\s*(.+)$/.exec(l); if (k) { last = k[1]; meta[last] = k[2].trim().replace(/^["']|["']$/g, ''); } else if (li && last) meta[last] += ' ' + li[1].trim(); }
  return { meta, body: t.slice(m[0].length) };
}
const clean = b => b.replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, a, b2) => b2 || a).replace(/\n{3,}/g, '\n\n').trim();
const notes = [], cards = {};
for (const f of walk(VAULT).sort()) {
  const rel = path.relative(VAULT, f), name = path.basename(f, '.md'), { meta, body } = front(fs.readFileSync(f, 'utf8'));
  if (/client/i.test(path.dirname(rel))) { if (!name.startsWith('_')) cards[name.toLowerCase()] = { meta, body: clean(body).slice(0, 6000) }; continue; }
  if (/agent-brain/.test(meta.tags || '')) notes.push({ name, rel, text: `## ${name}\n${clean(body)}` });
}
fs.writeFileSync(path.join(here, 'src', 'vault.json'), JSON.stringify({ built: new Date().toISOString(), notes, cards }));
console.log(`vault.json: ${notes.length} brain notes, ${Object.keys(cards).length} client cards (${Object.keys(cards).join(', ')}) from ${VAULT}`);
