# Hero prototype 02

Opening scene of the home page in the screen-print direction.

- Copy is real HTML: "Hi, I'm Ye Zheng." / **Launch sooner. Land better.** / subline.
- Intro (≤ 2.2 s, skipped by any scroll, tap or key): the period after "sooner" takes off as a small plane and flies behind the window mullion.
- Scroll is one continuous camera move in five beats:
  1. Hero: hold, then push towards the window sky while the plane climbs away.
  2. Sky: the room gives way to a dot-matrix globe that pulls back into view.
  3. Route: Changzhou → Carbondale → New York → Shanghai → Toronto lights up, one caption per stop.
  4. Push into Toronto.
  5. Track sideways through the work cards (draft copy).
- "Work" in the header and the skip link jump straight to the cards.
- `prefers-reduced-motion`: final frame, no camera move.
- The illustration is a single flat image for now, so the camera moves it as one layer. Real parallax needs layered artwork (foreground, figure and desk, mullions, sky, city).

```
npm install
npm run dev
```
