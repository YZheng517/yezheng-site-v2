# Camera prototype 01

A throwaway prototype to test the feel of the home page's one continuous camera move, before any final illustration exists. All art is placeholder.

Five beats, driven by scroll (GSAP ScrollTrigger, scrubbed, snapping to stops):

1. **Desk** — push in toward the window
2. **Through the window** — the sky is made of squares; the camera flies through them
3. **Route** — pull out over a globe of squares as the plane traces five stops
4. **Toronto** — push into the Toronto point, which opens onto a street corner
5. **Work** — track sideways along project cards; a card opens its page with a view transition

Rules it tests: text is in the HTML and visible at first paint; the intro (≤ 2.5 s) skips on any input; the whole move fits ~5 viewports of scroll; reduced motion falls back to stacked scenes; mobile keeps push and pull with fewer layers and no mouse parallax.

```
npm install
npm run dev            # local preview
npm run build:preview  # static build with relative asset paths
```
