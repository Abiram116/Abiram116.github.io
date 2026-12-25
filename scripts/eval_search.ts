/** node scripts/eval_search.ts [indexDir] — scores the page's search on its own questions. */
import { readFileSync } from 'node:fs';
import { Engine } from '../src/search/engine.ts';

const dir = process.argv[2] ?? 'public/search';
const verbose = process.argv.includes('-v');
const bin = (f: string) => { const b = readFileSync(`${dir}/${f}`); return new Int8Array(b.buffer, b.byteOffset, b.length); };
const engine = new Engine({
  passages: JSON.parse(readFileSync(`${dir}/passages.json`, 'utf8')),
  vectors: bin('passages.bin'),
  tokens: bin('tokens.bin'),
  vocab: readFileSync(`${dir}/vocab.txt`, 'utf8').split('\n'),
});
const sets = JSON.parse(readFileSync('scripts/search_eval.json', 'utf8')) as Record<string, [string, string | null][]>;

for (const [name, rows] of Object.entries(sets)) {
  let first = 0, top3 = 0, answerable = 0, refused = 0, none = 0, falseRefusal = 0;
  for (const [q, gold] of rows) {
    const r = engine.search(q, 3);
    const h = r.hits[0];
    const tag = `d=${h.dense.toFixed(2)} c=${h.cover.toFixed(2)}`;
    if (gold === null) {
      none++;
      if (!r.answered) refused++;
      if (verbose || r.answered) console.log(r.answered ? 'WRONGLY ANSWERED' : 'refused        ', tag, q, '=>', engine.passages[h.i].t.slice(0, 70));
      continue;
    }
    answerable++;
    const re = new RegExp(gold.replace('(?i)', ''), gold.startsWith('(?i)') ? 'i' : '');
    const ok = r.hits.map((x) => re.test(engine.passages[x.i].t));
    if (ok[0] && r.answered) first++;
    if (ok.some(Boolean) && r.answered) top3++;
    if (!r.answered) falseRefusal++;
    if (verbose || !ok[0] || !r.answered) console.log(!r.answered ? 'WRONGLY REFUSED ' : ok[0] ? 'ok             ' : 'miss           ', tag, q, '=>', `[${engine.passages[h.i].p}]`, engine.passages[h.i].t.slice(0, 90));
  }
  console.log(`${name}: first ${first}/${answerable}, top three ${top3}/${answerable}, refused ${refused}/${none} it can't answer, wrongly refused ${falseRefusal}\n`);
}
