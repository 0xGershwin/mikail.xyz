// Forbidden-name check without writing the names down: the take-home company (and its contact)
// must never appear on the site. We store only SHA-256 hashes of the lowercased terms and compare
// every word, and every pair of adjacent words (with and without a space), against them.
// Usage as a CLI: node tools/names.mjs [paths...]  (defaults to the repo, minus _inputs, .git, node_modules)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const HASHES = new Set([
  '7f2e2f138de1a192ea7367e45ffe5a67c7e809357fd05d1132279b6224c690bc',
  '635b99ea5c1f30eaaf8cbfb97d1f07e840a7a637b2d7759c15038bf2aa1c44ab',
  '2d2e7c7b359bfb69a69263124d51344509ed107b9aebd7418022f8e8eb62a8bb',
]);
const h = (s) => crypto.createHash('sha256').update(s).digest('hex');

export function findForbidden(text) {
  const words = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const hits = [];
  for (let i = 0; i < words.length; i++) {
    const cands = [words[i]];
    if (i + 1 < words.length) cands.push(`${words[i]} ${words[i + 1]}`, `${words[i]}${words[i + 1]}`);
    for (const c of cands) if (HASHES.has(h(c))) hits.push(i);
  }
  return hits;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const SKIP = new Set(['_inputs', '.git', 'node_modules', '.astro']);
  const roots = process.argv.slice(2).length ? process.argv.slice(2) : ['.'];
  let bad = 0, files = 0;
  const walk = (p) => {
    const st = fs.statSync(p);
    if (st.isDirectory()) { if (!SKIP.has(path.basename(p))) for (const f of fs.readdirSync(p)) walk(path.join(p, f)); return; }
    files++;
    const hits = findForbidden(p + '\n' + fs.readFileSync(p).toString('latin1'));
    if (hits.length) { bad++; console.log(`!! ${p}: ${hits.length} hit(s)`); }
  };
  roots.forEach(walk);
  const log = execSync('git log --format=%B', { encoding: 'utf8' });
  const logHits = findForbidden(log).length;
  console.log(`${files} files scanned, ${bad} with a forbidden name; commit messages: ${logHits ? logHits + ' hit(s)' : 'clean'}`);
  process.exitCode = bad || logHits ? 1 : 0;
}
