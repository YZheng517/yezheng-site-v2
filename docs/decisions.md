# Design & Build Decisions · yezhengmarketing.com v2

The second version of my site, rebuilt from scratch. This file records the design and technical decisions as they are made — later it becomes the script for the "How this site is built" page.

Status: ✅ decided · 🟡 to confirm · ⏳ open

---

## Concept

### Theme — take it apart, then build it back
Pull a surface story apart, compare it from different angles (brand ↔ data, marketing ↔ tech, the brief ↔ the real goal, English ↔ Chinese), then adjust, combine and rebuild. The "signal" is what you find once it's apart. ✅

### Hero copy ✅
- Typed line (small, mono): `hi, I'm Ye Zheng.`
- Headline (largest type on the page): **I build AI agents that make go-to-market teams faster.**
- Chinese version: 我搭建 AI agent，让增长和投放团队跑得更快。
- Identity line + two buttons: *See the work* · *Book a call*
- Hierarchy: what I do comes first, the name second. 🟡 may be revisited in Figma
- (The Chinese line above is the copy for the `/zh` version of the site.)

### Bilingual ✅
English by default, Chinese switchable — like Canadian EN/FR sites.

---

## Visual

### Tone & colour ✅
Quiet and restrained. Cobalt blue as the primary colour, a little vermilion / ochre red, ink black, cream / grey paper; grass green as an occasional accent. Not cute, not childish. Information should land fast while the typography, motion and craft still show.

Rejected: high-energy street collage; dark "tech" UI; chibi / scrapbook styles.

### Illustration style — cut paper ✅
Flat colour shapes with paper grain. Few shapes, simple silhouettes, no facial detail on the character. Motion is mostly layered parallax, like sheets of paper sliding over each other.
Illustrations are AI-generated as a separate track: style refs → character sheet (front / back / side) → three poses → scene elements → vectorised layers.

### No regional decoration ✅
No deliberate cultural motifs in the visuals.

---

## Home page — one continuous camera move ✅

No cuts. Scroll drives the camera forward and back through layered cut-paper scenes, pushing in and pulling out for depth.

| Beat | Camera | What you see |
|---|---|---|
| 1 · Desk | **Push in** | From the room toward the window; the girl and desk slide out to the sides (nearer layers move faster) |
| 2 · Through the window | **Push in** | The sky outside is made of small squares; the camera flies through them |
| 3 · Route | **Pull out** | Following the plane, the globe appears; the route passes five stops: Changzhou (BS, Information Management & Information Systems) → Carbondale, IL (exchange semester — passed through) → New York (MS, Fordham) → Shanghai → Toronto (MBA) |
| 4 · Landing in Toronto | **Push in** | The Toronto point grows into the street corner of the next scene |
| 5 · Work | Track sideways | Project cards line up; click one and the camera pushes into its case study |

**Where the interaction comes from**
- Scroll controls the camera directly — forward and back — with smoothing, so it never stops abruptly
- The mouse shifts near and far paper layers slightly, like turning your head
- Opening a project continues the camera move instead of a hard page load

Plan: build a scrollable prototype with placeholder colour blocks first, tune the feel, then commission illustration layers to match.

### Data & AI, in paper — "the paper slowly learns to compute" ✅
- ① **Changzhou stop:** a line of SQL is typed; the result becomes a paper card.
- ② **Square globe:** the globe is made of small cobalt squares that light up red where the plane passes.
- ③ **Through the squares** (the site's signature move): the camera flies through the squared-up sky instead of cutting between screens.
- ④ streaming project text / ⑤ an agent easter egg on the laptop screen — pick one later. 🟡

Rejected: dark tech UI, particle / glow "AI" effects.

---

## Motion rules ✅
1. **Text first.** Headline, identity line and buttons are in the HTML and visible on first paint (≤ 1 s). Only `hi, I'm Ye Zheng.` is typed.
2. **Always skippable.** Any interaction jumps an intro animation to its end state. No loader, no forced wait. A persistent **Work** link jumps straight to projects.
3. **Length budget.** Opening ≤ 2.5 s; the whole continuous camera move fits in about 5 viewports of scroll.
4. **Scroll scrubs, then snaps.** Scroll drives the camera directly; when scrolling stops it settles at the nearest stop, and that stop's text appears at once.
5. **Reduced motion.** Camera moves become cross-fades between stops; content is identical.
6. **Mobile.** Push and pull stay (done with scale, cheap to render); 3 paper layers instead of 5–6; no mouse parallax; shorter scroll; text never sits on top of illustration.

---

## Pages & features
- **About** — portrait treated with a sliced-offset cut, not on the home hero. ✅
- **Book a call** — Cal.com, synced with Apple Calendar. 🟡
- **"How this site is built"** — its own page with an AI-made explainer video, done last. Text first (crawlers can't read video), transcript and English and Chinese captions, `VideoObject` schema, video tracking (play / 50% / complete). ✅
- **The site is the stack demo** — bilingual routing, booking, tracking, SEO/GEO, personalization and motion each double as a working example. ✅

## Tech stack ✅
- **Rendering:** Static Site Generation (SSG) — every page is built to HTML at deploy time; interactive islands load JavaScript only where needed; future dynamic features (AI Q&A, forms) run on Cloudflare Workers
- **Framework:** Astro, with interactive components in React; TypeScript throughout
- **Animation:** GSAP with scroll-scrubbed camera moves
- **Hosting:** Cloudflare Workers with Static Assets
- **Later:** a small standalone tool built with Next.js on a subdomain

## Tooling ✅
- Design in **Figma**; Figma MCP into VS Code at build stage.
- Notes in **Obsidian** (this repo opened as a vault).
- Code in this repo, built with **Claude Code**; third-party skills listed in `skills-toolkit.md`.

---

## ⏳ Open
1. Tracking depth: web GTM only, or server-side GTM too
2. Services as its own page or a home-page module
3. How "quiet" and "playful" coexist — current rule: one small joke per screen
