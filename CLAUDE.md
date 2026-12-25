# Personal Portfolio — sreeabiram

Static portfolio of four pages, deployed to GitHub Pages at `Abiram116.github.io`.
Vite + vanilla TypeScript, with `three` and `lenis` as the only runtime
dependencies. All content is plain HTML, so every page reads fine before (or
without) any JavaScript.

- `./run_all.sh` for the dev server (5173), `./run_all.sh --preview` for the real build (4173)
- `npm run check` typechecks, `npm run eval:ask` scores the question box,
  `npm run eval:search` scores its fallback search through the project docs
- Pushing to `main` deploys through `.github/workflows/deploy.yml`

Every change to this site must be checked against the design handbook below.

---

## Design handbook (Ran Segall / Flux Academy)

**Goal:** a portfolio's job is to build *trust* and *preference* so people want to
hire me. Everything on the page must serve that. If a section doesn't build trust
or preference, it doesn't belong.

### The 15-second test

A visitor must be able to answer three questions without scrolling:

1. **Whose site is this?** — name/logo, top-left.
2. **What do they do?** — the role, stated or clearly implied.
3. **Why should I care?** — the value proposition.

### Home page structure (in this order)

1. **Hero** — name/logo, role, value-prop headline, one clear CTA button.
   Must be fully visible without scrolling.
2. **Trust-building** — social proof: testimonials, company/institution logos,
   awards, numbers (years, projects shipped). With no client work yet, get
   creative — a quote from a professor or past manager, a university or
   certification logo, anything that signals credibility.
3. **Why work with me** — services/process and what makes me different.
   State a clear, even bold, point of view.
4. **The work** — curate **4–6 best projects** (2–4 is fine when starting out),
   not everything ever made. Quality > quantity > "real client work."
   Thumbnails must be *designed* — proper mockups, never raw screenshots.
   Each links to a full case study. Mind context (show apps in device mockups),
   focus (don't clutter), and art direction (one consistent style).
5. **About** — a real photo, personality, what I'm like to work with. People hire
   people. Naming specific interests helps attract the right kind of employer.
6. **Call to action** — always close with a clear next step (contact button,
   email, booking link). Never leave a visitor at a dead end.

### Case study pages

- **Lead with the bottom line** — final result first, process after.
- Structure: **Hero (final design) → Project description (client, problem, my
  role) → Process → Outcomes.**
- Keep it skimmable: short sections, clear headers, 1–2 paragraphs max per
  section. People skim; they don't read essays.
- Explain the **problem solved**, not "made it pretty" — critical for UX/product
  work where visuals alone don't prove value.

### Copy and language

Write for the target audience (AI engineering hiring managers and recruiters),
not a generic default. Match their vocabulary.

---

## Checklist — verify before shipping any change

- [ ] Clear name/logo in the nav
- [ ] Clear value prop in the hero
- [ ] Easy-to-find contact button
- [ ] Photo and intro of me
- [ ] Some form of social proof
- [ ] ~4 curated best projects (not a dump of everything)
- [ ] Mobile responsive
- [ ] Scannable homepage — no unnecessary clicks to learn who I am / what I do
- [ ] Professional mockups, not raw screenshots
- [ ] Own domain

---

## Current gaps against the handbook

Known deviations, kept here so they aren't rediscovered each session:

- **No testimonials.** None exist. The strip under the hero (internships,
  certifications, the LogIQids rank) carries the trust section. Never invent a quote.
- **No separate case study pages.** Each project links to its code, and Jignasa to
  its write-up. If one is ever written, Space Learn deserves it most.
- **No résumé/CV download.** The one he has shows his phone number, so ask before
  publishing it.
- **Own domain:** currently `Abiram116.github.io`.

### Lines that go out of date

- Omaha Technologies: "until March 2027" is on Home, in `src/parts/end.html`, and in
  `src/search/answers.ts` and `projects.ts`.
- The AI page says "Checked on 25 December 2026". The chip export bill was waiting
  for the president's signature, with a deadline of 1 January 2027.
- The AI page also quotes Altman from December 2026, counts about 149,000 signatures
  on the superintelligence statement, and names Model 8 and its 14-day test as the newest.
- Its Model 7 chapter (`#silent`) follows two December 2026 reports, and the question
  box repeats it (`silent` in `answers.ts`).

## The pages

- **Home** (`index.html`): hero, experience, four projects, about, a door to the AI
  page, contact. The hero shows his photo sharp, in front of the wall. A portrait made
  of tiles was tried and rejected because his face wasn't clear.
- **On AI** (`ai/index.html`): his view of where AI is going, told in 3D scenes. Every
  fact links to its source and the opinions are his. Don't add a claim without a
  source that was opened and read, and say so when something is an estimate.
- **Ask** (`ask/index.html`): the question box.
- **Play** (`play/index.html`): his games, and on computers the switches that slow the page down.
- `src/parts/` holds the head, the menu bar and the closing section, shared by all four.
  A small plugin in `vite.config.ts` puts them in: `<!-- part:end light=dusk -->`.

He asked for the testing section to go, because Jignasa isn't that big an
achievement. Keep test results to a line or two.

## The wall

One wall of small 3D tiles (about 20,000 on a laptop, 11,000 on a phone) sits
behind every page, lit by one sun. A tile's brightness comes only from its tilt, so
the wall can draw things: his shadow, a tissue scan, a forgetting curve, the globe,
the AI scenes, search results, and a playable bit of Grave Dash.

- `src/wall/` is the engine: `Wall.ts` (tiles, springs, camera, shadows),
  `shaders.ts`, `light.ts` (time of day), `painters.ts` (flat pictures), `story.ts`
  (the AI page's scenes and pictures, loaded only when a page needs them), `scene.ts`
  (what every 3D scene shares) and `edge.ts` (the singularity film).
- Tiles belong to the page, not the screen. Rows are recycled as you scroll, and
  rows at rest cost nothing. Layout is read in `measure()` on resize, never while
  scrolling.
- With a mouse, Lenis scrolls and the canvas is fixed. With touch, the phone
  scrolls natively and the canvas rides in the page (`.rides`), 200px taller than
  the screen at each end.
- `data-wall="name"` marks where on the page a painter draws, `data-light` sets
  the hour for a section, `data-breeze` lets its tiles sway. `data-wide` marks what
  phones skip: the wall doesn't draw it there and CSS hides it.
- `src/main.ts` connects scrolling to the light, the camera and the painters.
- Painters write numbers in `post` or draw with fills and text in `draw`. Never draw
  another canvas onto the wall's: Chrome then moves it to the graphics card, and
  reading it back costs about 7 ms on every frame, everywhere on the page.
- Screens sit in `.mount` (one), `.mount-set` (a desktop window and two phones) or
  `.mount-games`. Their rims and corners are part of the image files.
- `scores` in `story.ts` is a chart: figure 5.1.2.A of Anthropic's December 2026 risk
  update, read off the picture. Good enough to draw, not to quote.
- On Play, `Graves` in `painters.ts` is the skulls you can cut. `gravedash.mp4` is
  the silent loop; `gravedash-trailer.mp4` (15 MB) loads only when someone asks for it.
- The three switches in `#speed` really turn the optimisations off. They restore
  themselves when the section leaves the screen; keep it that way.

### 3D scenes (`.act`, `data-scene`)

- Each scene has a heading, three steps of text and a picture, and comes in two
  versions. **Pinned** (a mouse and some room): the page holds still while scrolling
  builds the picture behind the words. **Simple** (phones, tablets, narrow windows,
  reduced motion): the heading, one picture that plays once, then the words. The
  query is in `src/util.ts` and `src/style.css`; change both.
- **Films** (`.act.one-take`, `film: Shot[]`) are one unbroken camera move over all the
  steps, with the words in a left column. The singularity scene is the only one. Its
  `build()` adds shapes of its own to the wall, `abyss` is its light, and `uNear` darkens
  the wall's last rows in front of a low camera. Don't name the class `film`: the phone
  on Play uses that.
- `src/acts.ts` places the camera. A scene lists the points that must stay in view in
  `shots()`, and the camera fits them into the space the words leave free. So a scene
  can't cover the text on any screen; never position the camera by hand. A scene that
  needs its own size takes it from `wide` and `high`. The crowd once took it from the last
  frame it had drawn, and on a phone's first visit there was none, so you saw its edges.
- The camera follows the scroll with some weight (`Heavy`). Tied straight to it, the
  picture jumped with every notch of a mouse wheel, although no frame was late.
- `f.put(...)` stands a loose block anywhere, for things that move freely. `stop` is
  the moment the simple version freezes at. `prepare()` is for slow sums, done a few
  milliseconds at a time while the page is quiet.
- The wall isn't drawn when nothing on it moves. A scene with shapes of its own
  (`build`) is the exception and is always drawn while it is on screen. When it wasn't,
  the black hole froze each time the scrolling stopped.
- A scene never plays backwards on its way out. It keeps its last picture, leaves with
  the page and sinks as one piece (`fade`), while the camera levels out. The picture
  above a scene sinks before the camera leans in (`lead`, `wall.cover`), or it would
  show behind the heading. He noticed both.
- He once sent a screenshot of blocks covering a paragraph. After changing a scene,
  look at it at several window sizes, not just one.

### Phones are their own layout

- `stacked` in `src/util.ts` and the matching query in `src/style.css` decide it.
  Change them together.
- He asked for phones to stay simple: no pinned scenes, plain text. Then he missed the
  pictures, so the scenes a phone skips are there as photos (`part:photo`,
  `public/media/ai/`), with a caption where the words next to them don't explain them.
- On the AI page every topic has the same order: its title in white on the wall, its
  picture, then its words on paper (`.words`). The parts inside a scene do the same on
  the paper: title, photo, words. Only a new topic gets a band of wall. He couldn't tell
  topics apart before, and photos that stuck to the top and covered each other looked
  weird to him, so they simply scroll now.
- A picture only shows what the words next to it are about. He saw a finished scene
  above its explanation and asked how anyone was meant to understand it. So on phones
  the live picture stops after the first step, and the later steps have photos.
- A picture plays while most of it is on the screen. On its way off the top it stops
  where it is and leaves like a photo, and nothing is drawn for it. He asked who was meant
  to watch a scene that was already leaving.
- Under paper that covers the whole screen the wall sleeps, and its clock with it
  (`wall.paper`, set in `measure()`). A new kind of full-width pale block belongs in that list.
  Moving the canvas and drawing it always go together, or a fast flick shows an old picture.
- The page must have its full height before any code runs, or a reload loses the reader's
  place. So the space for a scene's picture (`.plot`) is in the HTML. The wall has
  `overflow-anchor: none`, because Chrome once held on to it and every reload went to the top.
- After changing a scene, retake its photos with `scripts/phone_photos.mjs`. The two of
  `#people` have 11,232 tiles, and `PHOTO` in `main.ts` works out the numbers from that.
- Navigation is a dock at the bottom. Fingers brush the wall sideways, a tap makes a
  ring, tilting the phone moves the light.
- Nothing tilts or reflows on touch, and the name and email stay on one line.

### Keeping it smooth

Measured on a real GPU with a brand-new browser profile, because a first visit is
the slow one, and on a phone layout with the processor slowed 4x. Late frames are only
half of it: also check how evenly the camera moves with real wheel notches, and that a
moving scene keeps moving at rest. Check that the page really scrolled, too: a test swipe
once did nothing, and every number looked perfect. What cost frames, so it isn't reintroduced:

- Large `box-shadow` blurs. Use the gradients and `public/media/shadow.webp`.
- Rounding a screenshot in CSS. The corners are cut in the image files.
- Starting a video mid-scroll. It waits until the page is at rest, and the Grave
  Dash one also waits until the tiles have stopped.
- Animating the nav underline.
- Drawing every pixel of a 5K screen. The wall stops at 6 million, and `tune()` gives up
  sharpness before motion, on 120 Hz screens too.
- Setting up the question box in one go. It is built in 4 ms slices.
- The first time anything is drawn. `rehearse()` in `main.ts` and `warm()` in
  `Wall.ts` draw each kind of thing once while the page loads: leaning screenshots,
  a sheet's shadow, fading words, the big name, a loose block. A new kind of picture
  probably belongs there too. Words that fade in place and words that fade as they move
  count as two kinds.
- The page colour is set on the root element, not through a custom property that
  every element inherits.

### Scrolling and the keyboard

- All smooth scrolling goes through `Scroller` in `src/scroll.ts`, never plain Lenis. Lenis
  can creep towards a target of exactly half a pixel forever, and until it stops it
  drags the page back from the scrollbar and the keyboard.
- In a pinned scene only one step shows at a time. Tabbing to a link in a hidden step
  scrolls to that step (`hidden()` in `acts.ts`), so a new scene works by keyboard too.
- A trackpad already glides, so `Scroller` follows it closely and smooths only wheels with
  notches. It leaves sideways swipes, pinches and zoomed-in pages to the browser. This was
  tested with simulated trackpads, never on a real Mac.

## The question box

No language model and no server. Everything it can say was written ahead of time in
`src/search/`, and it picks the closest answer in the browser.

- `answers.ts`: about him, about AI, and replies to jokes, insults and nonsense.
- `projects.ts`: each project and job, one answer per kind of question.
- `details.ts`: narrower questions about one project.
- `skills.ts`: "do you know X?", always naming the project it can be checked in.
- `brain.ts` does the matching: shared words, similar meaning (`engine.ts`), and what
  was asked before, so "and the stack?" works. If nothing fits it quotes the project
  docs, or says it doesn't know.
- `public/search/` holds the word table and the project docs. Rebuild it with
  `scripts/build_index.py` when those docs change. The script skips any paragraph with
  a phone number or an email address in it; keep that.

To add an answer, write what it says and several ways people would ask it, add two or
three questions to `scripts/ask_eval.json`, and run `npm run eval:ask`. To see what it
says: `npm run eval:ask -- say "your question"`. Answers are in his voice, so a new
opinion or a fact that isn't on the site or in a repo needs his OK first. When he
hasn't said something in public, the answer is that it isn't here.

## Conventions

- Palette and type live in `:root` in `src/style.css`; reuse those custom
  properties rather than hard-coding colours. `--calm` is written by JavaScript
  as the light changes.
- The sun colour (`--sun`) is an accent for one thing at a time. Don't spread it.
- Browsers and chat apps remember the icon and the share pictures by file name. When one
  changes, give it a new name (`public/assets/`, `src/parts/head.html`, each page's head).
- No custom cursor and no preloader. Both were tried and rejected.
- No scrollbar at the side. He asked for it to be hidden.
- Space Learn is a two-person project. Retrieval and the evaluation suite are
  Nandhitha's work; never present those results as Abiram's.
- Grave Dash is Abiram's own work. The site used to say two people made it; he corrected
  that, and every commit is his. Its repo is private, so don't link it.
- Every number on the page must trace to a repo, his résumé or a linked source. If it can't, leave it out.
- Preserve accessibility: real `alt` text, `aria-hidden` on decorative elements,
  `:focus-visible` outlines, the `prefers-reduced-motion` block, and the
  fallbacks for no WebGL (`.no-wall`) and no JavaScript.
- Add explicit `width`/`height` to new images to avoid layout shift.
