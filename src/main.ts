import { Act } from './acts';
import { setupAsk } from './ask';
import { middle, setupArena, setupSwitches, setupTrailer } from './play';
import { Scroller } from './scroll';
import { $, $$, clamp, simple, smooth, stacked, still, touch } from './util';
import type { Painter, Pose } from './wall/Wall';
import type { Hour } from './wall/light';

const root = document.documentElement;
/** how many tiles the wall had when the photos of the people scene were taken */
const PHOTO = 11232;

// --- plain page behaviour, independent of the wall ---

const copy = $<HTMLButtonElement>('#copy');
copy?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('sreeabirammandava@gmail.com');
    copy.textContent = 'Copied';
  } catch {
    copy.textContent = 'Couldn’t copy. Select the address instead';
  }
  setTimeout(() => (copy.textContent = 'Copy address'), 2200);
});

/** Smoothed scrolling with a mouse or a trackpad. Fingers on glass keep the phone's own scrolling, which nothing beats. */
const lenis = !still && !touch ? new Scroller() : null;

const glide = (y: number) => { if (lenis) lenis.scrollTo(y); else scrollTo({ top: y, behavior: still ? 'auto' : 'smooth' }); };
/** Bring something to the upper part of the screen, unless it's there already. */
const reveal = (el: HTMLElement) => {
  const top = el.getBoundingClientRect().top, phone = stacked.matches;
  if (phone ? Math.abs(top - 16) < 8 : top > 60 && top < innerHeight * 0.45) return;
  glide(scrollY + top - (phone ? 16 : 110));
};

const links = $$<HTMLAnchorElement>('.dock a');
/** Links to a place on this page follow the scroll; links to other pages just say which page this is. */
const here = (a: HTMLAnchorElement) => a.pathname === location.pathname && !!a.hash;
for (const a of links) if (!a.hash && a.pathname === location.pathname) a.setAttribute('aria-current', 'page');
/**
 * A recording starts once its frame is upright and the page has come to rest.
 * A browser's first video frame costs it 50 to 100 ms, which you would feel
 * mid-scroll and can't see when nothing is moving. Until then there's the poster.
 */
const films = $$<HTMLVideoElement>('video[loop]').map((v) => ({ v, seen: false, ready: false, wait: (): boolean => false }));
/** Start whichever film can start. True if one is waiting for the wall to settle. */
const playFilms = () => {
  let waiting = false;
  if (!still) for (const f of films) if (f.seen && f.ready && f.v.paused) { if (f.wait()) waiting = true; else f.v.play().catch(() => {}); }
  return waiting;
};
for (const f of films) {
  new IntersectionObserver(([e]) => { f.seen = e.isIntersecting; if (!f.seen) f.v.pause(); }).observe(f.v);
  if (still) f.v.setAttribute('controls', '');
}

setupTrailer(lenis, () => films.forEach((f) => f.v.pause()), () => playFilms());

/**
 * The first time a browser draws a leaning picture, or the same one upright, it
 * builds a GPU program for it, which drops frames if that happens mid-scroll. So
 * both are drawn once while the page loads, 6px wide, in a corner, along with
 * the other kinds of picture: a sheet's shadow, words that fade as they move and
 * words that fade in place, which the browser treats as two different things.
 */
async function rehearse() {
  const box = document.createElement('div');
  box.className = 'rehearsal';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<div class="sheet"></div><div class="bay"><figure class="mount"><img src="/media/space-today.webp" alt=""></figure></div><div class="bay"><figure class="mount-set"><div class="phone"><img src="/media/space-today.webp" alt=""></div></figure></div><i>a</i><i>a</i>';
  // a picture with nothing see-through in it is drawn in yet another way
  const poster = $<HTMLVideoElement>('video[poster]')?.poster;
  if (poster) box.append(Object.assign(new Image(), { src: poster, alt: '' }));
  document.body.append(box);
  await Promise.all([...box.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  for (const lean of ['.5', '1']) {
    box.style.setProperty('--in', lean);
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
  }
  box.remove();
}

/** Decode the screenshots while the hero is being read, not mid-scroll. */
async function warmMedia() {
  for (const img of $$<HTMLImageElement>('.mount img, .pane img, .phone img')) {
    img.loading = 'eager';
    await img.decode().catch(() => {});
    await new Promise((r) => setTimeout(r, 60));
  }
  if (!still && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) for (const f of films) { f.v.preload = 'auto'; await new Promise((r) => setTimeout(r, 1500)); }
}

// --- the wall ---

async function raiseWall() {
  const rehearsed = simple() ? null : rehearse();
  const story = $('.act') || $('[data-wall="mind"]');
  const [{ Wall, REST }, { DAY, emptyLight, mixLight }, P, S] = await Promise.all([
    import('./wall/Wall'), import('./wall/light'), import('./wall/painters'), story ? import('./wall/story') : null,
    document.fonts.load('40px "Special Gothic Expanded One"'),
  ]);
  // Lenis moves the page in step with our frames, so the canvas can stay fixed.
  // Native scrolling runs ahead of us, so there the canvas has to ride on the page.
  const rides = !lenis;
  root.classList.toggle('rides', rides);
  const canvas = $<HTMLCanvasElement>('#wall')!;
  const wall = new Wall(canvas, { still, over: rides ? 200 : 0, film: !rides && !!$('.one-take') });

  // --- what each part of the page draws: `data-wall` names the picture ---
  const heat = new P.Heat(434), graves = new P.Graves();
  const pictures: Record<string, () => Painter> = {
    shade: () => P.shade('/media/hero.webp', () => wall.invalidate()),
    bands: () => P.bands, scan: () => P.scan, curve: () => P.curve, sort: () => P.sort,
    frames: () => P.frames(wall.frames), cost: () => P.cost(wall.work),
    heat: () => heat, graves: () => graves, name: () => P.lettering('ABIRAM'), ...S?.pictures,
  };
  for (const el of $$('[data-wall]')) wall.add(el, pictures[el.dataset.wall!]());
  const acts = $$('.act').map((el) => new Act(el, S!.scenes[el.dataset.scene!](), wall));
  // Tabbing to a link in a step that isn't showing yet takes you to that step.
  // Anywhere else the browser has already gone there, so a glide that's still running has to let go.
  let tabbed = false;
  addEventListener('keydown', (e) => { tabbed = e.key === 'Tab'; });
  addEventListener('pointerdown', () => { tabbed = false; });
  addEventListener('focusin', (e) => {
    const to = e.target as Node, act = acts.find((a) => a.el.contains(to)), y = act?.hidden(to) ?? null;
    if (y !== null) glide(y); else if (tabbed && !act) lenis?.scrollTo(scrollY, { immediate: true });
  });
  for (const f of films) if (f.v.closest('.games')) f.wait = () => graves.busy;
  if ($('#cut')) setupArena(wall, graves);
  if ($('#speed')) setupSwitches(wall);
  if ($('#ask-form')) setupAsk({
    onReady: (n) => { heat.count = n; wall.invalidate(); },
    onReply: (r, brain) => {
      if (stacked.matches) return;
      // rubbish lights nothing up
      heat.scores = r.asked ? brain.closeness(r.asked) : new Float32Array(brain.size);
      heat.hits = r.hits;
      heat.answered = r.hits.length > 0;
      wall.invalidate();
    },
    reveal,
  });

  // --- where everything is. Read when the layout changes, never while scrolling ---
  const hours = $$('[data-light]').map((el) => ({ el, h: el.dataset.light as Hour, top: 0 }));
  const airs = $$('[data-breeze]').map((el) => ({ el, v: +el.dataset.breeze!, top: 0, end: 0 }));
  const targets = links.filter(here).map((a) => ({ a, el: $(a.hash)!, top: 0 }));
  const mounts = $$('.mount, .mount-set, .mount-games').map((el) => ({ el, top: 0, h: 0, k: 0, film: films.find((f) => el.contains(f.v)) }));
  let V = innerHeight;
  /** page px to wall px: scrolling through a pinned scene doesn't move the wall */
  const toWall = (pageY: number) => { let y = pageY; for (const a of acts) y -= clamp(pageY - a.top, 0, a.len); return y; };

  const tiles = $('#tiles'), units = $$('[data-people]');
  /** Text that quotes how many tiles this screen holds. */
  const count = (n: number) => {
    if (tiles) tiles.textContent = `about ${(Math.round(n / 1000) * 1000).toLocaleString('en')}`;
    // The wall as everyone alive, 8.2 billion, shared between the tiles you can see. On phones the last two numbers describe a photo.
    const share = (tiles: number) => Math.round(8.2e9 / tiles / 1e4) * 1e4, each = share(n), theirs = stacked.matches ? share(PHOTO) : each;
    for (const u of units) { const k = u.dataset.people!; u.textContent = (k === 'each' ? each : Math.round(+k > 1e4 ? +k / theirs : theirs / +k)).toLocaleString('en'); }
  };

  const measure = () => {
    const plain = simple(), narrow = stacked.matches;
    V = rides ? wall.size.V : innerHeight;
    const at = (el: Element) => { const r = el.getBoundingClientRect(); return { top: r.top + scrollY, h: r.height }; };
    let before = 0;
    for (const a of acts) { a.measure(plain, before); before += a.len; }
    for (const x of hours) x.top = at(x.el).top;
    // on a phone only the picture of a section is on the wall; its words are on paper, and nothing sways under them
    for (const x of airs) { const r = at((narrow && $('.bay', x.el)) || x.el); x.top = r.top; x.end = r.top + r.h; }
    for (const x of targets) x.top = at(x.el).top;
    for (const x of mounts) { const r = at(x.el.parentElement!); x.top = r.top; x.h = r.h; }
    // A stage slides while it is pinned; on the wall it has one place. Pictures
    // marked data-wide are left out of the phone layout, so they get no place at all.
    wall.measure((pageY, el) => ((narrow && el.hasAttribute('data-wide')) || !el.getClientRects().length ? -1e9 : acts.find((a) => a.plot === el)?.place ?? toWall(pageY)));
    // whatever is under these can't be seen, so the wall needn't draw it
    if (rides) wall.paper = $$('.creds, .sheet, .words, .steps').map((el) => ({ w: el.getBoundingClientRect().width, ...at(el) })).filter((r) => r.h && r.w >= wall.size.W - 1).map((r) => [r.top, r.top + r.h] as [number, number]).sort((a, b) => a[0] - b[0]);
    count(Math.round((wall.size.W / wall.size.T) * (V / wall.size.T)));
    shown = ''; lastY = -1;
  };

  // --- time of day follows the scroll ---
  const light = emptyLight();
  let shown = '';
  // Set on the element itself. As an inherited --calm it restyled every element on the page, about 18 ms on a phone.
  const paintPage = () => { root.style.backgroundColor = `#${light.calm.getHexString()}`; };
  const veils = $$('#people .act-stage, .one-take .act-stage');
  const setHour = (y: number) => {
    const from = y + V * 0.05, to = y + V * 1.05;
    let a: Hour = 'morning', b: Hour = 'morning', k = 0;
    for (const { top, h } of hours) {
      if (top <= from) { a = b = h; k = 0; }
      else if (top < to) { b = h; k = smooth(clamp((to - top) / V)); break; }
      else break;
    }
    // Every new light means drawing the whole wall again. Most neighbours share an hour, and there it doesn't change at all; on a phone the rest goes in steps too small to see.
    if (a === b) k = 0; else if (stacked.matches) k = Math.round(k * 36) / 36;
    const key = `${a}${b}${k.toFixed(3)}`;
    if (key === shown) return;
    shown = key;
    mixLight(DAY[a], DAY[b], k, light);
    wall.setLight(light);
    if (k === 0 || k === 1) paintPage();
    if (!simple()) for (const v of veils) v.style.setProperty('--calm', `#${light.calm.getHexString()}`);
  };

  wall.onRender = () => { for (const a of acts) a.pin(); };
  // whatever is above a scene makes way as the scene takes over, and so does what is below a film
  wall.cover = (y) => acts.reduce((k, a) => k * (1 - (y < a.place ? a.lead : a.hush)), 1);

  // --- pointer ---
  const solid = 'a, button, input, .sheet > *, .step, .bay-note, [data-wall="graves"]';
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    wall.brush(e.clientX, e.clientY, e.movementX, e.movementY);
    wall.lean((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    if (S) S.gaze.x = (e.clientX / innerWidth) * 2 - 1, S.gaze.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  addEventListener('click', (e) => {
    if ((e.target as Element).closest(solid) || !e.detail) return;
    wall.ring(e.clientX, e.clientY, touch ? 1.3 : 1);
  });

  // --- fingers: stroke the wall sideways, or tap it ---
  if (touch) {
    let fx = 0;
    addEventListener('touchstart', (e) => { fx = e.touches[0].clientX; }, { passive: true });
    addEventListener('touchmove', (e) => {
      const p = e.touches[0], dx = p.clientX - fx;
      fx = p.clientX;
      if ((e.target as Element).closest(solid)) return;
      // while the page scrolls the wall moves with the finger, so only sideways travel is a stroke
      wall.brush(p.clientX, p.clientY, dx * 1.6, 0, 6);
    }, { passive: true });
  }

  // --- the phone itself is the pointer: tilting it moves the light ---
  const tilt = $<HTMLButtonElement>('.tilt');
  type Asks = { requestPermission?: () => Promise<PermissionState> };
  let restB = NaN, restG = 0;
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    const turned = screen.orientation?.angle ?? 0;
    const b = turned === 90 ? -e.gamma : turned === 270 ? e.gamma : e.beta, g = turned === 90 ? e.beta : turned === 270 ? -e.beta : e.gamma;
    if (Number.isNaN(restB)) { restB = b; restG = g; if (tilt) tilt.hidden = true; }
    // whatever angle you hold it at becomes the middle, slowly
    restB += (b - restB) * 0.012; restG += (g - restG) * 0.012;
    const x = clamp((g - restG) / 22, -1, 1), y = clamp((b - restB) / 22, -1, 1);
    wall.lean(x, y); wall.shine(x * 0.9, y * 0.8, 1);
  };
  if (touch && !still && 'DeviceOrientationEvent' in window) {
    const D = DeviceOrientationEvent as unknown as Asks;
    // most phones just send the readings; an iPhone sends none until you've been asked
    addEventListener('deviceorientation', onTilt);
    if (D.requestPermission && tilt) {
      setTimeout(() => { tilt.hidden = !Number.isNaN(restB); }, 1500);
      tilt.addEventListener('click', async () => {
        const ok = await D.requestPermission!().catch(() => 'denied');
        tilt.hidden = true;
        if (ok === 'granted') addEventListener('deviceorientation', onTilt);
      });
    }
  }

  // --- screenshots stand up off the wall as they arrive (not on phones, where they just sit still) ---
  const standUp = (y: number) => {
    if (still) return;
    for (const m of mounts) {
      if (m.top + m.h < y || m.top > y + V * 1.2) continue;
      const k = simple() ? 1 : smooth(clamp((y + V * 1.04 - m.top) / (V * 0.62)));
      // once a picture is up it stays up
      if (k > m.k) m.el.style.setProperty('--in', (m.k = k).toFixed(4));
      if (m.film) m.film.ready = m.k > 0.9999;
    }
  };

  // --- which section is on screen: the nav, and whether there is a breeze ---
  let current = -1;
  const whereAmI = (y: number) => {
    let now = -1;
    targets.forEach((t, i) => { if (t.top <= y + V * 0.45) now = i; });
    if (now !== current) {
      targets[current]?.a.removeAttribute('aria-current');
      targets[now]?.a.setAttribute('aria-current', 'true');
      current = now;
    }
    wall.breezeT = still ? 0 : airs.find((a) => a.end > y + V * 0.1 && a.top < y + V * 0.9)?.v ?? 0;
  };

  const note = $('#frame-note');
  if (note) setInterval(() => {
    if (wall.frames.length < 60 || document.hidden || !note.offsetParent) return;
    const m = middle(wall.frames, 120);
    note.textContent = `On the wall: how long your device takes between frames of this page. Right now, ${m.toFixed(1)} ms, or ${Math.round(1000 / m)} a second. The dark line is 60 a second.`;
  }, 500);

  // --- opening shot: start low against the tiles, rise to face them ---
  const intro = !still && !!$('.hero') && scrollY < innerHeight * 0.4;
  // quicker on the AI page, where the globe can only come in once the camera has nearly settled
  let began = performance.now();
  const rise = $('.story') ? 1500 : 2300;
  const open = (k = clamp((performance.now() - began) / rise)): Pose | null => {
    if (!intro || k >= 1) return null;
    const e = 1 - (1 - k) ** 4, { W, T } = wall.size;
    return { pitch: 1.18 * (1 - e), yaw: -0.5 * (1 - e), dist: 0.34 + 0.66 * e, tx: (1 - e) * W * 0.2, ty: (1 - e) * T * -8, tz: 0 };
  };

  let lastY = -1, last = performance.now(), restAt = Infinity;
  measure();
  setHour(scrollY);
  await Promise.all([wall.warm(), Promise.race([rehearsed, new Promise((r) => setTimeout(r, 1500))])]);
  began = performance.now();
  if (intro) {
    const f = ($('.hero-shade') ?? $('.story-orb') ?? canvas).getBoundingClientRect();
    wall.waveFrom(f.left + f.width / 2, Math.min(f.bottom, V), 0.55, 760);
  }
  root.classList.add('wall-on');
  setTimeout(warmMedia, intro ? 1900 : 300);
  // sums the scenes will need, a few milliseconds at a time
  if (!simple()) void (async () => {
    for (const a of acts) {
      let from = performance.now();
      for (const _ of a.scene.prepare?.() ?? []) if (performance.now() - from > 2.5) { await new Promise((r) => setTimeout(r, 12)); from = performance.now(); }
    }
  })();

  const pose = (y: number, dt: number, k?: number) => {
    let scene: Pose | null = null, on: Act | undefined;
    // two can be on screen while one gives way to the next; the one leaning in further has the camera
    for (const a of acts) { const p = a.run(y, dt, V, simple()); if (p && (!scene || p.pitch > scene.pitch)) { scene = p; on = a; } }
    wall.setPose(scene ?? open(k) ?? REST, on ? on.place + on.h / 2 : null);
  };
  let density = devicePixelRatio;
  const pass = (now: number) => {
    lenis?.raf(now);
    const y = scrollY, dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (y !== lastY) { setHour(y); standUp(y); whereAmI(y); lastY = y; restAt = now + 180; }
    else if (now > restAt) { paintPage(); restAt = playFilms() ? now + 250 : Infinity; }
    pose(y, dt);
    wall.tick(now, toWall(y));
    // the window was dragged to a sharper screen, which doesn't always count as a resize
    if (density !== devicePixelRatio) { density = devicePixelRatio; relayout(); }
  };
  let frozen = false;
  const loop = (now: number) => { if (!frozen) pass(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);

  // --- layout changes: rotation, a resized window, answers arriving, fonts loading ---
  let queued = 0;
  const relayout = () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(() => { wall.resize(); measure(); }); };
  addEventListener('resize', relayout);
  new ResizeObserver(relayout).observe(document.body);

  // lets the test scripts freeze the page at any scroll position
  if (location.search.includes('shot')) {
    Object.assign(window, { __wall: wall, __shot: (k = 1) => {
      frozen = true; wall.resize(); measure();
      const y = scrollY;
      setHour(y); standUp(y); whereAmI(y);
      for (const a of acts) a.rest();
      for (let i = 0; i < 400; i++) pose(y, 0.05, k);
      wall.settle(toWall(y), 3);
    } });
  }
}

raiseWall().catch((err) => {
  console.warn('The tile wall could not start; showing the page without it.', err);
  root.classList.remove('js');
  for (const f of films) f.ready = true;
  addEventListener('scrollend', playFilms);
  root.classList.remove('wall-on');
  if ($('#ask-form')) setupAsk({ onReady() {}, onReply() {}, reveal });
});
