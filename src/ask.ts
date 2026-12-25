/**
 * The question box. All of it runs here in the page: the answers and the index
 * are files, and nothing anybody types is sent anywhere. What to say is decided
 * in search/brain.ts; this only shows it.
 */
import type { Brain, Reply } from './search/brain.ts';
import { touch } from './util';

interface Hooks {
  /** how many things there are to show on the wall */
  onReady(count: number): void;
  onReply(r: Reply, brain: Brain): void;
  /** bring something into view, the way this page scrolls */
  reveal(el: HTMLElement): void;
}
/** Answers kept on the page, the newest one included. */
const KEEP = 5;
let set = false;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') => {
  const n = document.createElement(tag);
  // textContent, always: what people type is only ever shown, never run
  if (text) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const link = (text: string, url: string) => { const a = el('a', text); a.href = url; return a; };

export function setupAsk(hooks: Hooks) {
  if (set) return;
  set = true;
  const form = document.querySelector<HTMLFormElement>('#ask-form')!, input = form.querySelector('input')!, out = document.querySelector<HTMLElement>('#ask-out')!;
  let brain: Promise<Brain> | null = null, waiting = false, last = '', asked = 0;

  const load = () =>
    (brain ??= (async () => {
      // a connection that has died shouldn't keep anyone waiting: after a minute, say so and let them try again
      const signal = AbortSignal.timeout?.(60_000), get = async (f: string) => {
        const r = await fetch(`/search/${f}`, { signal });
        if (!r.ok) throw new Error(`${f}: ${r.status}`);
        return r;
      };
      const [{ Engine }, { Brain }, passages, vectors, tokens, vocab] = await Promise.all([
        import('./search/engine.ts'), import('./search/brain.ts'),
        get('passages.json').then((r) => r.json()), get('passages.bin').then((r) => r.arrayBuffer()),
        get('tokens.bin').then((r) => r.arrayBuffer()), get('vocab.txt').then((r) => r.text()),
      ]);
      // in small pieces while somebody is reading, in one go once they're waiting for it
      const hurry = () => waiting;
      const engine = await Engine.gradually({ passages, vectors: new Int8Array(vectors), tokens: new Int8Array(tokens), vocab: vocab.split('\n') }, hurry);
      const b = await Brain.gradually(engine, hurry);
      hooks.onReady(b.size);
      return b;
    })().catch((err) => { brain = null; throw err; }));

  /** One question with its answer. */
  function show(q: string, r: Reply): HTMLElement {
    const box = el('article', '', 'reply');
    box.append(el('h2', q, 'asked'));
    r.say.forEach((t) => box.append(el('p', t, 'answer')));
    for (const x of r.quotes) {
      const f = el('figure'), by = el('figcaption');
      by.append(link(x.from, x.url));
      f.append(el('blockquote', x.text), by);
      box.append(f);
    }
    if (r.links.length) {
      const p = el('p', '', 'more');
      p.append(...r.links.map((l) => link(l.t, l.u)));
      box.append(p);
    }
    if (r.next.length) {
      const list = el('ul', '', 'tries');
      list.setAttribute('aria-label', 'Ask next');
      list.append(...r.next.map((t) => { const li = el('li'), b = el('button', t); b.type = 'button'; li.append(b); return li; }));
      box.append(list);
    }
    return box;
  }

  async function ask(typed: string, by: 'typing' | 'button' | 'page') {
    const q = typed.replace(/\s+/g, ' ').trim();
    if (!q) { input.focus(); return; }
    const turn = ++asked;
    if (by !== 'page') { waiting = true; last = q; input.value = ''; out.setAttribute('aria-live', 'polite'); }
    // only say so if it takes long enough to notice
    const slow = setTimeout(() => { if (turn === asked) out.prepend(el('p', 'One moment, still loading the answers.', 'state')); }, 180);
    let b: Brain;
    try {
      b = await load();
    } catch {
      if (turn !== asked) return;
      const p = el('p', 'The answers didn’t load. Check your connection and ask again, or ', 'state'), a = el('a', 'email me');
      a.setAttribute('href', `mailto:sreeabirammandava@gmail.com?subject=A%20question%20from%20your%20site&body=${encodeURIComponent(q)}`);
      p.append(a, '.'); out.replaceChildren(p);
      return;
    } finally { clearTimeout(slow); }
    if (turn !== asked) return;
    // the example that was already there makes way for the first real question
    if (out.dataset.example) { delete out.dataset.example; out.replaceChildren(); b.forget(); }
    const r = b.reply(q), box = show(q, r);
    out.querySelectorAll('.state, .reply .tries').forEach((x) => x.remove());
    out.prepend(box);
    while (out.children.length > KEEP) out.lastElementChild!.remove();
    if (by === 'page') out.dataset.example = 'yes';
    hooks.onReply(r, b);
    if (by === 'page') return;
    // the examples have done their job, and the answer needs the room
    form.parentElement!.querySelector(':scope > .tries')?.remove();
    if (touch) input.blur();
    // the button that was pressed is gone, so the next stop is the box; on a phone that would open the keyboard
    if (by === 'button' && !touch) input.focus({ preventScroll: true });
    hooks.reveal(form);
  }

  form.addEventListener('submit', (ev) => { ev.preventDefault(); ask(input.value, 'typing'); });
  document.querySelector('#ask')!.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest('.tries button');
    if (b) ask(b.textContent!, 'button');
  });
  // the up arrow brings the last question back, to fix a word in it
  input.addEventListener('keydown', (ev) => { if (ev.key === 'ArrowUp' && !input.value && last) { ev.preventDefault(); input.value = last; } });

  // sent before this was ready, the form reloads the page with the question in the address
  const early = new URLSearchParams(location.search).get('q')?.slice(0, input.maxLength);
  if (early) { history.replaceState(null, '', location.pathname); ask(early, 'typing'); return; }
  const start = () => load().then(() => { if (!asked) ask(form.dataset.example!, 'page'); }).catch(() => {});
  input.addEventListener('focus', start, { once: true });
  // 2 MB is a lot to send somebody who asked for less data, so they get it when they start typing
  if (!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 700)))(start);
}
