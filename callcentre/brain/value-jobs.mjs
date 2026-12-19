#!/usr/bin/env node
// Value every job in the company brain: hours a week x cost per hour. Build the top one first.
//   node value-jobs.mjs [brainDir]   -> writes <brainDir>/VALUE.md and prints the ranking
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(process.argv[2] || path.dirname(fileURLToPath(import.meta.url)));
const walk = (d, o = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory() && !e.name.startsWith('_')) walk(p, o);
    else if (e.name.endsWith('.md')) o.push(p);
  }
  return o;
};
const jobs = [];
for (const f of walk(path.join(dir, 'departments'))) {
  const m = /^---\n([\s\S]*?)\n---/.exec(fs.readFileSync(f, 'utf8'));
  if (!m) continue;
  const meta = {};
  for (const line of m[1].split('\n')) { const k = /^(\w[\w-]*):\s*(.*)$/.exec(line); if (k) meta[k[1]] = k[2].trim(); }
  if (meta.type !== 'job') continue;
  const h = +meta.hours_per_week || 0, c = +meta.cost_per_hour || 0;
  jobs.push({ job: path.basename(f, '.md'), dept: meta.department, h, c, value: h * c, file: path.relative(dir, f) });
}
jobs.sort((a, b) => b.value - a.value);
const rows = jobs.map((j, i) => `| ${i + 1} | ${j.job} | ${j.dept} | ${j.h} h x $${j.c} | **$${j.value}/wk** | ${j.file} |`);
const total = jobs.reduce((s, j) => s + j.value, 0);
const md = `---
type: job-values
tags: [internal]
updated: ${new Date().toISOString().slice(0, 10)}
---
# What every job is worth

Hours a week x cost per hour. Build an agent for the top one first; every new agent reads the same brain, so each one is faster.

| # | Job | Department | Hours x cost | Value | File |
|---|---|---|---|---|---|
${rows.join('\n')}

Total: **$${total}/week** of work described in the brain.
`;
fs.writeFileSync(path.join(dir, 'VALUE.md'), md);
for (const j of jobs) console.log(`${String(j.value).padStart(5)}  ${j.dept}/${j.job}`);
console.log(`total $${total}/week -> ${path.join(dir, 'VALUE.md')}`);
