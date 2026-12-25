/**
 * Scores the question box on real-sounding questions, rubbish included.
 *
 *   npm run eval:ask            the dev set, and the button check
 *   npm run eval:ask -- test    the questions that weren't used for tuning
 *   npm run eval:ask -- say "what is upwise" "and the stack?"    see the answers
 */
import { readFileSync } from 'node:fs';
import { ANSWERS } from '../src/search/answers.ts';
import { Brain } from '../src/search/brain.ts';
import { Engine } from '../src/search/engine.ts';
import { DETAILS } from '../src/search/details.ts';
import { PROJECTS } from '../src/search/projects.ts';

const dir = new URL('../public/search/', import.meta.url), bin = (f: string) => new Int8Array(readFileSync(new URL(f, dir)));
const engine = new Engine({ passages: JSON.parse(readFileSync(new URL('passages.json', dir), 'utf8')), vectors: bin('passages.bin'), tokens: bin('tokens.bin'), vocab: readFileSync(new URL('vocab.txt', dir), 'utf8').split('\n') });
const t0 = performance.now(), brain = Brain.now(engine);
const [mode = 'dev', ...rest] = process.argv.slice(2);

if (mode === 'say') {
  for (const q of rest) {
    const r = brain.reply(q);
    console.log(`\n> ${q}\n[${r.id}] ${r.say.join('\n')}`);
    for (const x of r.quotes) console.log(`  “${x.text}” (${x.from})`);
    if (r.links.length) console.log('  links:', r.links.map((l) => `${l.t} <${l.u}>`).join('  '));
    if (r.next.length) console.log('  next: ', r.next.join(' | '));
  }
} else {
  const set = JSON.parse(readFileSync(new URL('ask_eval.json', import.meta.url), 'utf8'))[mode] as ([string, string] | [string, string][])[];
  let good = 0, all = 0, slow = 0;
  for (const c of set) {
    brain.forget();
    for (const [q, want] of (Array.isArray(c[0]) ? c : [c]) as [string, string][]) {
      const t = performance.now(), r = brain.reply(q); slow = Math.max(slow, performance.now() - t); all++;
      if (new RegExp(want).test(r.id)) good++;
      else console.log(`  ${q}  →  ${r.id}   (wanted ${want})`);
    }
  }
  console.log(`${mode}: ${good} of ${all} right (${((100 * good) / all).toFixed(1)}%). Slowest answer ${slow.toFixed(1)} ms.`);
  if (mode === 'dev') {
    for (const [phrase, ids] of brain.clashes()) console.log(`  “${phrase}” is claimed by ${ids.join(' and ')}`);
    // every button has to lead to the answer it was offered for
    let bad = 0;
    const ids = new Set([...ANSWERS.flatMap((a) => [a.id, ...(a.next ?? [])]), ...PROJECTS.flatMap((p) => Object.keys(p.says).map((f) => `${p.id}:${f}`)), ...Object.entries(DETAILS).flatMap(([p, l]) => l.map((d) => `${p}:+${d.id}`))]);
    for (const id of ids) {
      const chip = brain.chip(id);
      if (!chip) continue;
      brain.forget();
      const got = brain.reply(chip).id;
      if (got !== id) { bad++; console.log(`  button “${chip}”  →  ${got}   (wanted ${id})`); }
    }
    const missing = ANSWERS.flatMap((a) => (a.next ?? []).filter((n) => !brain.chip(n)));
    console.log(bad ? `${bad} buttons lead somewhere else` : 'every button leads to its answer', missing.length ? `; no button text for ${[...new Set(missing)].join(', ')}` : '');
  }
}
console.log(`(${brain.size} things to say, ready in ${(performance.now() - t0).toFixed(0)} ms)`);
