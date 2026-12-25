import type Lenis from 'lenis';
import { $, $$, still } from './util';
import type { Graves } from './wall/painters';
import type { Wall } from './wall/Wall';

/** The full trailer, fetched only when somebody asks for it. */
export function setupTrailer(lenis: Lenis | null, pause: () => void, resume: () => void) {
  const cinema = $<HTMLDialogElement>('#cinema'), watch = $<HTMLAnchorElement>('#watch');
  if (!cinema || !watch) return;
  const trailer = $<HTMLVideoElement>('video', cinema)!;
  watch.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || !cinema.showModal) return;
    e.preventDefault();
    if (!trailer.src) trailer.src = watch.href;
    cinema.showModal(); lenis?.stop();
    pause();
    trailer.play().catch(() => {});
  });
  cinema.addEventListener('click', (e) => { if (e.target !== trailer) cinema.close(); });
  cinema.addEventListener('close', () => { trailer.pause(); lenis?.start(); resume(); });
}

/** Grave Dash: a line drawn through the tiles is the blade. */
export function setupArena(wall: Wall, graves: Graves) {
  const arena = $('[data-wall="graves"]')!, cut = $('#cut')!;
  if (still) { cut.hidden = true; return; }
  let from: { c: number; r: number } | null = null;
  const end = (hit: boolean) => { if (from) { from = null; if (hit) graves.release(); else graves.drop(); wall.invalidate(); } };
  arena.addEventListener('pointerdown', (e) => {
    from = wall.pick(e.clientX, e.clientY);
    if (from) { graves.draws(from.c, from.r, from.c, from.r); wall.invalidate(); }
  });
  addEventListener('pointermove', (e) => {
    const to = from && wall.pick(e.clientX, e.clientY);
    if (from && to) { graves.draws(from.c, from.r, to.c, to.r); wall.invalidate(); }
  }, { passive: true });
  addEventListener('pointerup', () => end(true));
  // the browser takes the finger away when it decides to scroll
  addEventListener('pointercancel', () => end(false));
  cut.addEventListener('click', () => { graves.show(); wall.invalidate(); });
}

export const middle = (a: number[], n: number) => { const s = a.slice(-n).sort((x, y) => x - y); return s[s.length >> 1] ?? 0; };

/** Three switches that really turn the optimisations off, and turn themselves back on once out of sight. */
export function setupSwitches(wall: Wall) {
  const buttons = $$<HTMLButtonElement>('[data-opt]'), verdict = $('#verdict')!;
  const ms = $('#meter-ms')!, more = $('#meter-more')!;
  const flip = (b: HTMLButtonElement, on: boolean) => {
    const opt = b.dataset.opt as keyof typeof wall.opt;
    if (wall.opt[opt] === on) return;
    b.setAttribute('aria-checked', String(on));
    if (opt === 'batch') wall.setBatch(on); else wall.opt[opt] = on;
    wall.invalidate();
    const off = buttons.filter((x) => x.getAttribute('aria-checked') === 'false').length;
    verdict.textContent = off === 0 ? 'Everything is on.' : off === 3 ? 'All three off. This is what the first draft felt like. Scroll away and it fixes itself.' : 'Scroll away and it fixes itself.';
  };
  buttons.forEach((b) => b.addEventListener('click', () => flip(b, b.getAttribute('aria-checked') !== 'true')));
  let watching = false;
  new IntersectionObserver(([e]) => {
    watching = e.isIntersecting;
    if (!watching) buttons.forEach((b) => flip(b, true));
  }, { threshold: 0.02 }).observe($('#speed')!);
  setInterval(() => {
    if (!watching || wall.frames.length < 60 || document.hidden) return;
    const w = wall.work.slice(-40), mean = w.reduce((a, b) => a + b, 0) / w.length;
    const { calls, moving } = wall.stat;
    ms.textContent = `${mean.toFixed(1)} ms`;
    more.textContent = `of work per frame, on your device. ${calls.toLocaleString('en')} draw calls, ${moving.toLocaleString('en')} tiles being worked out, ${Math.min(999, Math.round(1000 / middle(wall.frames, 40)))} frames a second. The dark line is 16.7 ms, the most a frame can take at 60 a second.`;
  }, 500);
}
