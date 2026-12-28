# The One-Take uses plain TypeScript, not React

The stack allows React islands, but the One-Take and the Reel are written as plain TypeScript modules driven by one GSAP timeline. Every Beat shares one camera, one clock and one scroll position; splitting them into framework components would add a render layer and a hydration step to code that redraws every frame, for no benefit. React stays available for ordinary interactive parts such as forms.
