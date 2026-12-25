/**
 * Hybrid search that runs entirely in the browser.
 *
 * Dense side: a static embedding table (potion-base, distilled from BGE). A
 * sentence vector is the mean of its token vectors, so there is no model to
 * run, only a lookup. Sparse side: BM25. Neither score is trusted alone, and
 * when both are weak the answer is "not in here" rather than the least bad hit.
 */
export interface Passage { p: string; h: string; t: string; u: string; q?: string[] }
export interface Hit { i: number; score: number; dense: number; cover: number }
export interface Result { hits: Hit[]; dense: Float32Array; answered: boolean }

export interface IndexFiles {
  passages: Passage[];
  vectors: Int8Array;
  tokens: Int8Array;
  vocab: string[];
}

const STOP = new Set(
  ('a an and any are as at be been but by can could did do does for from had has have he her him his how i if in ' +
    'into is it its me my of on or she so some than that the their them then there these they this those to up us ' +
    'was we were what when where which who whom whose why will with would you your about tell abiram abirams sree ' +
    'mandava ever much many get got give explain describe show work works worked working use uses used using make ' +
    'makes made thing things project projects know').split(' '),
);

/** Below these, nothing in the index is close enough to quote. Tuned on scripts/search_eval.json "dev". */
export const LIMITS = { dense: 0.44, cover: 0.34, strong: 0.62, low: 0.35, exact: 0.7 };

export const stem = (w: string) =>
  w.replace(/(ations?|ing|ers?|ed|es|s)$/, (m, _g, at: number) => (at >= 3 ? '' : m)).replace(/(.{3,})(e|y|i)$/, '$1');

export class Engine {
  readonly passages: Passage[];
  private readonly dims: number;
  private readonly tok = new Map<string, number>();
  private readonly tokens: Int8Array;
  private readonly vectors: Float32Array;
  private readonly tf: Map<string, number>[] = [];
  private readonly df = new Map<string, number>();
  private readonly len: number[] = [];
  private avg = 1;
  private readonly asks: Float32Array[][] = [];

  constructor(f: IndexFiles, gradual = false) {
    this.passages = f.passages;
    this.tokens = f.tokens;
    this.dims = f.tokens.length / f.vocab.length;
    this.vectors = new Float32Array(f.vectors.length);
    if (!gradual) for (const _ of this.build(f));
  }

  /** Builds the same index a few milliseconds at a time, so a phone never drops a frame for it. */
  static async gradually(f: IndexFiles, hurry = () => false): Promise<Engine> {
    const e = new Engine(f, true);
    let from = performance.now();
    for (const _ of e.build(f)) {
      if (performance.now() - from < 4 || hurry()) continue;
      await new Promise((r) => setTimeout(r, 9));
      from = performance.now();
    }
    return e;
  }

  /** The work, with a place to pause after every small piece. */
  private *build(f: IndexFiles) {
    for (let i = 0; i < f.vocab.length; i++) {
      this.tok.set(f.vocab[i], i);
      if (i % 500 === 0) yield;
    }
    for (let i = 0; i < f.passages.length; i++) this.unit(f.vectors, i * this.dims, this.vectors);
    for (const p of f.passages) {
      const words = this.words(`${p.p} ${p.h} ${p.t} ${(p.q ?? []).join(' ')}`);
      const tf = new Map<string, number>();
      for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1);
      for (const w of tf.keys()) this.df.set(w, (this.df.get(w) ?? 0) + 1);
      this.tf.push(tf);
      this.len.push(words.length);
      yield;
    }
    this.avg = this.len.reduce((a, b) => a + b, 0) / this.len.length;
    for (const p of f.passages) {
      this.asks.push((p.q ?? []).map((q) => this.embed(this.content(q))));
      yield;
    }
  }

  /** True for a whole word the model has seen, which covers nearly all everyday English. */
  isWord(w: string) { return this.tok.has(w); }

  private unit(src: Int8Array, at: number, out: Float32Array) {
    let n = 0;
    for (let d = 0; d < this.dims; d++) n += src[at + d] ** 2;
    n = Math.sqrt(n) || 1;
    for (let d = 0; d < this.dims; d++) out[at + d] = src[at + d] / n;
  }

  private words(s: string): string[] {
    return (s.toLowerCase().match(/[a-z0-9+#]+/g) ?? []).filter((w) => !STOP.has(w)).map(stem);
  }

  /** "he", "abiram" and filler carry no signal here: every passage is about him. */
  private content(s: string): string {
    return (s.match(/[\p{L}\p{N}+#-]+/gu) ?? []).filter((w) => !STOP.has(w.toLowerCase())).join(' ') || s;
  }

  /** BERT-style WordPiece: split on punctuation, then greedy longest match. */
  tokenize(s: string): number[] {
    const out: number[] = [];
    const parts = s.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu, '').match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? [];
    for (const word of parts) {
      let at = 0;
      const ids: number[] = [];
      while (at < word.length) {
        let end = word.length;
        let id: number | undefined;
        for (; end > at; end--) {
          id = this.tok.get((at ? '##' : '') + word.slice(at, end));
          if (id !== undefined) break;
        }
        if (id === undefined) { ids.length = 0; break; }
        ids.push(id);
        at = end;
      }
      out.push(...ids);
    }
    return out;
  }

  embed(s: string): Float32Array {
    const v = new Float32Array(this.dims);
    for (const id of this.tokenize(s)) for (let d = 0; d < this.dims; d++) v[d] += this.tokens[id * this.dims + d];
    let n = 0;
    for (const x of v) n += x * x;
    n = Math.sqrt(n) || 1;
    return v.map((x) => x / n);
  }

  /** `only` keeps the search inside one project's docs. */
  search(query: string, k = 3, only?: string): Result {
    const N = this.passages.length;
    const q = this.embed(this.content(query));
    const terms = [...new Set(this.words(query))];
    const idf = (w: string) => {
      const df = this.df.get(w) ?? 0;
      return Math.log(1 + (N - df + 0.5) / (df + 0.5));
    };
    const weight = terms.reduce((a, w) => a + idf(w), 0) || 1;

    const dense = new Float32Array(N);
    const sparse = new Float32Array(N);
    const cover = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let dot = 0;
      for (let d = 0; d < this.dims; d++) dot += q[d] * this.vectors[i * this.dims + d];
      for (const a of this.asks[i]) {
        let s = 0;
        for (let d = 0; d < this.dims; d++) s += q[d] * a[d];
        if (s > dot) dot = s;
      }
      dense[i] = dot;
      for (const w of terms) {
        const f = this.tf[i].get(w);
        if (!f) continue;
        sparse[i] += (idf(w) * f * 2.2) / (f + 1.2 * (0.25 + (0.75 * this.len[i]) / this.avg));
        cover[i] += idf(w) / weight;
      }
    }
    const top = Math.max(...sparse) || 1;
    const hits = this.passages
      .map((_, i) => ({ i, dense: dense[i], cover: cover[i], score: 0.6 * dense[i] + 0.4 * (sparse[i] / top) }))
      .filter((h) => !only || this.passages[h.i].p === only)
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
    const h = hits[0];
    // Subword vectors think "GPA" and "GPU" are close, so at least one real word has to match.
    const answered = h.cover > 0 && (h.dense >= LIMITS.strong ||
        (h.dense >= LIMITS.dense && h.cover >= LIMITS.cover) ||
        (h.dense >= LIMITS.low && h.cover >= LIMITS.exact));
    return { hits, dense, answered };
  }

  /** The sentence inside a passage that best matches the question. */
  bestSentence(query: string, i: number): string {
    const text = this.passages[i].t;
    const parts = text.split(/(?<=[.!?])\s+(?=[A-Z“"])/);
    if (parts.length < 2) return text;
    const q = this.embed(query);
    const terms = new Set(this.words(query));
    let best = parts[0];
    let max = -1;
    for (const s of parts) {
      const e = this.embed(s);
      let dot = 0;
      for (let d = 0; d < this.dims; d++) dot += q[d] * e[d];
      const overlap = new Set(this.words(s).filter((w) => terms.has(w))).size;
      const v = dot + 0.12 * overlap;
      if (v > max) { max = v; best = s; }
    }
    return best;
  }
}
