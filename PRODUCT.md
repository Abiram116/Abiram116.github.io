# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + vanilla TypeScript, compiled to a fully static bundle and deployed to
GitHub Pages from `dist/`. **Hard constraint: no backend, no server runtime, no
hosting cost.** Three.js draws the background wall and Lenis smooths scrolling;
there is no UI framework. Four pages: Home, On AI, Ask, Play.

## Users

**Primary:** hiring managers, founders and engineers at AI-first startups and
product teams, screening a final-year candidate for an AI engineering role. They
skim fast, they care whether the candidate has actually shipped a working system,
and they want to see architecture judgment — not a credential list.

**Secondary:** recruiters doing a first pass, and peers arriving from GitHub or
LinkedIn.

## Product Purpose

A personal portfolio whose only job is to build trust and preference so that the
visitor wants to hire Sree Abiram as an AI engineer. Success = the visitor
understands who he is, what he builds, and how to contact him, and comes away
believing he can own an AI feature end to end.

## Positioning

An AI Engineer intern and final-year undergraduate who builds complete AI systems
rather than notebook demos: agents, search that cites its sources, and the apps
people use them through. He also has a view on where AI is going, and argues it with
sources.

The honest differentiator is the trajectory: unremarkable on paper, obsessive in
practice. Curiosity arrived before the marks did.

## Operating Context

Visitors arrive from a résumé link, LinkedIn, GitHub, or a recruiter's message,
usually on desktop during a screening pass, sometimes on a phone. They spend well
under a minute before deciding whether to keep reading. They will open GitHub in a
new tab if the work looks credible.

## Capabilities and Constraints

- Single-owner personal site; content changes are infrequent and hand-authored.
- Must remain deployable by `git push` to `main` with no manual steps.
- Must stay responsive; mobile is a real share of traffic from LinkedIn.
- Motion and 3D are explicitly requested by the owner, but must never block
  comprehension or reading, and must be fully disabled under
  `prefers-reduced-motion`.
- Domain is currently `Abiram116.github.io`; a custom domain is undecided.

### Terminology

RAG, agentic loop / ReAct, MCP, agent memory, vector store, embeddings — the
audience knows these words. Use them precisely rather than explaining them.

## Brand Commitments

- Name: **Sree Abiram Mandava**. Contact: sreeabirammandava@gmail.com.
- GitHub `Abiram116`, LinkedIn `sree-abiram-mandava-86b5a528b`.
- Voice: plain, specific, a little dry; confident without inflation. Willing to
  admit the unflattering parts of the story because they are true.
- The owner has explicitly released the previous visual identity (palette, type,
  tri-stripe motif, layout) — **nothing visual is pinned.** Content, facts and
  personality carry over; the old look is evidence and anti-reference only.

## Evidence on Hand

Real and verified:

- **Jignasa** — local-first AI assistant. Qwen3 via Ollama, FAISS, bge
  embeddings, Docling structure-aware PDF parsing, agentic ReAct tool loop,
  durable memory, queryable audit trail of agent decisions. FastAPI +
  React 19/TypeScript. `github.com/Abiram116/Jignasa`
- **Space Learn** — study app that answers from the student's own notes and names the
  page. Capstone by two people; retrieval and the evaluation are Nandhitha's.
  `github.com/Abiram116/New-Space-Learn`
- **UpWise** — turns saved links into a learning plan. Windows and Android. Solo.
- **Legion Vitals** — hardware monitor for his laptop. Solo.
- **AI Engineer intern, Omaha Technologies**, remote, October 2026 to March 2027.
  Source: the owner and his LinkedIn. What he works on there isn't public yet.
- **Research intern, deep learning, IIIT-H iHUB DATA**, Hyderabad, August to October
  2025. PyTorch model for labelling tissue in hyperspectral images. Source: his résumé.
- **Grave Dash** — one-thumb slasher for Android in Godot, built by two people, each
  with their own AI coding agent (his is Claude Code). Not released. Private repo.
- **Sky Rush** — his earlier flying game for Android, Kotlin and Filament. Archived.
- He plays a lot of games on his laptop and calls himself a big vibe coder.
- Archive (second-year): Image Colorization (autoencoder + U-Net, CUDA/RTX 4060),
  Handwritten Digit Recognition (MNIST + Django), LinSolverX (simplex/graphical/
  transportation solvers), Recipeasy (Google auth, meal calendar, GSAP).
- **Microsoft Certified: Azure AI Apps and Agents Developer Associate** (earned 4 October 2026,
  expires October 2027), **Microsoft Certified: Azure AI Fundamentals** and **AWS Certified Cloud
  Practitioner**. The owner also holds AWS Certified Developer – Associate but asked for it not to be shown.
- **7th rank across Hyderabad**, LogIQids Logical Reasoning Olympiad.
- Volunteered on a **Guinness World Record** — Dr. APJ Abdul Kalam's portrait
  built from Rubik's cubes.
- **Linguaskill B2** (Cambridge) English proficiency.
- B.Tech AI & Data Science, KL University, 2023–2027. Based in Hyderabad, India.
- Personal photography in `assets/photos/` (Kalam, Nambi Narayanan, BMW M4,
  Defender, cat/cow/monkey, six game covers).

Absences that must never be fabricated:

- **No testimonials, recommendations or written quotes** from anyone.
- **No full-time job, freelance or client work.** Two internships only. No shipped-to-users metrics, no
  user counts, no revenue, no company logos.
- A synthesized person who is not him must never be presented as him.

## Product Principles

1. **Trust over decoration.** Every section must move the visitor toward
   believing he can do the job. Effects that do not serve that are cut.
2. **Demonstrate, don't assert.** Show the architecture, the decisions and the
   trade-offs. "Built a RAG system" is a claim; a walkable agent graph is proof.
3. **Curate ruthlessly.** Four to six projects at most, best first. The archive
   exists to show growth, not volume.
4. **Honesty is the differentiator.** Weak spots and the absence of client work are
   stated plainly, never dressed up or invented around.
5. **Fast to comprehend, deep on demand.** Who/what/why in the first viewport;
   depth lives one click away, on the other pages and in the repos.

## Accessibility & Inclusion

- Full keyboard operability and visible focus for all interactive elements.
- `prefers-reduced-motion` must disable scroll-driven motion, 3D animation and
  autoplaying video, leaving a complete static experience.
- Real alt text on all imagery; decorative elements hidden from assistive tech.
- Colour contrast to WCAG AA against whatever palette the new world commits to.
