# Reference Sites

Each reference is broken down with the same set of questions. Notes record *how* it's done, not whether it looks good. The last section of each covers only what matters for decisions already made (see `decisions.md`).

---

## #1 · gizemakdag.com
**By** Gizem Akdağ — Creative Director & AI Artist · **Reviewed** 2026-12-02 · What I like: **the colour**

### How fast can you tell what this person does?
- The first screen is a full-bleed hand-drawn illustration (a blue-haired woman crying)
- One poetic line on the right about tears and projects
- Identity lives only in the top-left name and the browser title; no role, numbers or intro in the body
- Nav: Instagram · X · Store · Projects · Info

### How are projects presented?
- **Home:** each falling tear holds a project thumbnail; a "Falling now · up next" list on the right scrolls in sync
- **Projects:** full-screen grid of 24 — number + name + year + large image
- **Project page:** large serif title on the left with three metadata lines (Year / Medium / Client); images stacked on the right; "05 / 24" counter, ← → and Close. **No written narrative**
- **Info:** name + role, email, external links, client logo wall

### Where is motion used, and why?
- **Storytelling:** falling tears = project carousel
- **Guiding the eye:** the list highlight tracks the falling tear
- **Transitions:** Projects and project pages open as full-screen overlays
- No GSAP or Three.js detected — likely hand-written JS + CSS

### Bilingual / booking / mobile
- English only; no booking, email only
- Mobile: the illustration becomes the background; copy and the project list sit in a dark bottom sheet

### Technical notes
- Type: Instrument Serif (headings) + DM Mono (labels, small text)
- Single-page app with hash routing; with JS off the page only says "This portfolio needs JavaScript"

### What it means for us
- **SEO/GEO:** hash routing + JS rendering means crawlers and AI can't read the projects — avoid; every case study gets its own static URL
- **Worth borrowing:** the colour; serif + mono pairing; numbered project index

---

## #2 · katherineyhu.com
**By** Katherine Hu — Cornell CS student · **Reviewed** 2026-12-07 · What I like: **the experience-section motion**

### How fast can you tell what this person does?
- First screen: a large chibi-style hand-drawn face inside a hand-drawn frame
- Scrolling down: a black-and-white cut-out photo + handwritten name, with GitHub / LinkedIn / email icons
- The actual intro is on the second screen (About Me)

### How are projects presented?
- **About Me:** hand-drawn paper background with a row of personal objects; click each to learn more
- **Experience:** each role is a **music-player card**, auto-scrolling horizontally in an infinite marquee; click for details
- No separate project pages (single-page site)

### Where is motion used, and why?
- **The horizontal auto-scroll in Experience:** not a camera move — cards loop in place; it shows many roles in little space, with a playful "playlist" feel
- Frame-by-frame chibi character animation (layered canvas drawing)
- Background music (CC BY 4.0), credited on the page

### Bilingual / booking
- Neither

### Technical notes
- About 5 viewports tall, single page; no h1/h2 headings, very little text

### What it means for us
- **Tone:** warm, cute, scrapbook / comic — ours is quiet, cobalt + a little red. Borrow the **narrative device and motion**, not the palette or chibi style
- **Playlist-style horizontal cards:** good for project previews, but each project still needs its own URL
- **SEO:** no headings and little text — not something to copy
- **Cost of character animation:** multiple poses of the character are the biggest asset cost
