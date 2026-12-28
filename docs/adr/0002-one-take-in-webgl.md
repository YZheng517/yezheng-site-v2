# The One-Take is rendered in WebGL

The Plane, the globe and the Chase are drawn with three.js on one canvas, while the window illustration stays as three HTML image layers projected with the same camera maths. A real 3D plane and a dot-matrix globe of about 210,000 points could not be faked convincingly with CSS 3D transforms. Without WebGL the page falls back to the same scroll with the HTML layers only; with reduced motion every Beat becomes a fade.

## Considered Options

- **CSS 3D paper layers** (the first prototype): light, but the plane read as a flat cut-out and the globe as a picture.
- **Pre-rendered video scrubbed by scroll**: smooth everywhere, but heavy, blurry on large screens, and the words could not stay in the HTML.

## Consequences

About 200 KB of gzipped script on the home page only. Frame rate on phones and older laptops has to be checked on real devices before launch.
