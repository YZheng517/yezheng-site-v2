// The One-Take: one GSAP timeline drives the camera through every Beat (see GLOSSARY.md).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { World } from './world';

// Test hooks for frame-by-frame checks (scripts/film): only with ?debug in the address.
const debug = new URLSearchParams(location.search).has('debug');
const expose = (key: string, value: unknown) => { if (debug) (window as unknown as Record<string, unknown>)[key] = value; };
import { createReel } from './reel';
gsap.registerPlugin(ScrollTrigger);
const scroller = document.getElementById('scroller')!;
const setUnits = () => {
  document.documentElement.style.setProperty('--vh', scroller.clientHeight / 100 + 'px');
  document.documentElement.style.setProperty('--vw', scroller.clientWidth / 100 + 'px');
};
setUnits();
ScrollTrigger.defaults({ scroller });

const $ = (id: string) => document.getElementById(id)!;
const stage = document.querySelector('.stage') as HTMLElement;
const period = $('period'), canvas = $('gl') as HTMLCanvasElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const portrait = matchMedia('(max-aspect-ratio: 4/5)');
const data = JSON.parse($('worldData').textContent!);

// ---- Highlights reel (D-038) ----
const work = $('work');
const reel = createReel(work, JSON.parse($('reelData').textContent!));
const mq = { active: false, enter: 0 };
const renderMq = () => reel.setEnter(mq.enter);

// ---- route words ----
const wordEls = [...document.querySelectorAll<HTMLElement>('#words li')];
function words(r: number, on: boolean) {
  let last = -1;
  wordEls.forEach((li, i) => { const a = on && (r >= Number(li.dataset.at) || i === 0); li.classList.toggle('on', a); if (a) last = i; });
  wordEls.forEach((li, i) => li.classList.toggle('now', i === last && r < 3.98));
}

// ---- the depth layers of the hero follow the same camera as the WebGL scene ----
const layers = [
  { el: $('lyFar'), d: 70, far: true },
  { el: $('lyMid'), d: 12, far: false },
  { el: $('lyNear'), d: 8.5, far: false },
];
let world: World | null = null;
const prog = { intro: 0, hero: 0, dive: 0, route: 0, lift: 0 };
let frameRect = { left: 0, top: 0, width: 1, height: 1 };
function measure() {
  setUnits();
  const st = stage.getBoundingClientRect();
  const fr = $('frameBack').getBoundingClientRect();
  frameRect = { left: fr.left - st.left, top: fr.top - st.top, width: fr.width, height: fr.height };
}
function applyLayers() {
  if (!world) return;
  const D = world.heroDelta(), f = world.focal();
  const w = stage.clientWidth, h = stage.clientHeight;
  const ox = w / 2 - frameRect.left, oy = h / 2 - frameRect.top;
  for (const L of layers) {
    const dz = -D.z; // forward is -z in camera space
    const depth = L.d - dz;
    if (depth < 0.35) { L.el.style.opacity = '0'; continue; }
    const k = L.d / depth;
    const tx = -f * D.x / depth, ty = f * D.y / depth;
    L.el.style.transformOrigin = `${ox}px ${oy}px`;
    L.el.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${k})`;
    // near layers fade as they sweep past the lens; the sky gives way to night as the camera climbs
    const gone = 1 - Math.min(1, Math.max(0, (prog.dive - 0.05) / 0.42));
    const fade = L.far ? gone : Math.max(0, Math.min(1, (6 - k) / 2.5)) * gone;
    L.el.style.opacity = String(fade);
  }
}

// ---- build ----
let tl: gsap.core.Timeline | null = null;
let intro: gsap.core.Tween | null = null;
async function boot() {
  measure();
  try {
    // three.js loads as its own chunk, after the words and the scroll wiring are in place
    const { createWorld } = await import('./world');
    world = await createWorld(canvas, data.land, data.cities, data.stops);
  } catch (e) {
    // no WebGL: keep the still illustration and the text; the scroll still moves through the sections
    console.warn('WebGL unavailable, showing the still scene', e);
    canvas.remove();
    camera();
    return;
  }
  const info = () => {
    const st = stage.getBoundingClientRect();
    const pr = period.getBoundingClientRect();
    return {
      w: stage.clientWidth, h: stage.clientHeight,
      period: { x: pr.left + pr.width * 0.5 - st.left, y: pr.top + pr.height * 0.72 - st.top },
      art: (fx: number, fy: number) => ({ x: frameRect.left + fx * frameRect.width, y: frameRect.top + fy * frameRect.height }),
      portrait: portrait.matches,
      textLeft: !portrait.matches,
      handoff: () => {
        return reel.handoff(stage);
      },
    };
  };
  world.resize(info());
  // the Highlights plane is a still of the same 3D plane
  { const sp = reel.sheetSpec; reel.setPlaneSheet(world.snapshotSheet(sp.w, sp.h, sp.K, sp.STEP)); }
  const loop = (now: number) => { if (!(window as unknown as { __manual?: boolean }).__manual) { world!.set(prog); world!.frame(now); applyLayers(); } requestAnimationFrame(loop); };
  expose('__apply', applyLayers);
  requestAnimationFrame(loop);
  // rebuild on real size changes only (not the phone's address bar sliding in and out)
  let rz = 0, lastW = stage.clientWidth, lastH = stage.clientHeight;
  new ResizeObserver(() => {
    clearTimeout(rz);
    rz = window.setTimeout(() => {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (Math.abs(w - lastW) < 2 && Math.abs(h - lastH) < 140) { setUnits(); return; }
      lastW = w; lastH = h; measure(); world!.resize(info()); ScrollTrigger.refresh();
    }, 180);
  }).observe(scroller);
  document.fonts.ready.then(() => { measure(); world!.resize(info()); });

  // Opening: the period after the name takes off and loops round to the middle of the window (≤ 2.6 s, skippable).
  intro = gsap.to(prog, { intro: 1, duration: reduce.matches ? 0.01 : 2.7, ease: 'none', delay: reduce.matches ? 0 : 0.45,
    onStart: () => gsap.to(period, { opacity: 0.0, duration: 0.25, delay: 0.05 }) });
  const skip = () => { if (intro && intro.progress() < 1) intro.progress(1); };
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(e => addEventListener(e, skip, { once: true, passive: true }));
  camera();
  expose('__intro', intro); expose('__world', world);
}

function camera() {
  ScrollTrigger.getAll().forEach(t => t.kill());
  tl?.kill();
  const R = reduce.matches;
  tl = gsap.timeline({
    scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom bottom', scrub: R ? true : 1.6,
      onUpdate: (self) => {
        const w = tl ? tl.labels.work / tl.duration() : 0.9;
        const was = mq.active;
        mq.active = self.progress >= w - 0.02;
        if (mq.active !== was) reel.setActive(mq.active);
      },
      ...(R ? { snap: { snapTo: 'labels', duration: 0.01 } } : {}) },
    defaults: { ease: 'none' },
  });
  const W = (r: number) => words(r, true);
  tl.addLabel('hero', 0)
    .to('#hint', { autoAlpha: 0, duration: 0.2 }, 0.1)
    .add(() => { if (intro && intro.progress() < 1) intro.progress(1); }, 0.05)
    .to('#copy', { autoAlpha: 0, y: R ? 0 : -30, duration: 0.55, ease: 'power1.in' }, 0.75)
    // Beat 1 · the camera closes in on the plane; Ye's room and the window frame sweep past the lens
    .to(prog, { hero: R ? 0 : 1, duration: 1.6 }, 0.6)
    // Beat 2 · the plane climbs away, the camera chases it up through the motes and out over the Earth
    .to(prog, { dive: 1, duration: R ? 0.2 : 2.9 }, 2.2)
    .to('#route', { autoAlpha: 1, duration: 0.4 }, 4.5)
    .addLabel('route', 5.1)
    // Beat 3 · Changzhou to Toronto
    .to(prog, { route: 4, duration: 3, ease: 'sine.inOut', onUpdate: () => W(prog.route) }, 5.1)
    .to('#eq', { autoAlpha: 1, duration: 0.3 }, 8.05)
    .addLabel('sum', 8.35)
    // Beat 4 · up off the globe and into Highlights
    .to('#sum', { autoAlpha: 0, duration: 0.3 }, 9)
    .to(prog, { lift: 1, duration: R ? 0.2 : 1.7 }, 8.95)
    // the reel rises into frame as the camera tilts up off the globe: background first, then the cards in perspective, then the captions
    .fromTo('#work', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, ease: 'sine.inOut' }, 9.75)
    .fromTo('#rstage', { yPercent: R ? 0 : 32, rotationX: R ? 0 : 24, scale: R ? 1 : 0.9, transformPerspective: 1400, transformOrigin: '50% 100%' },
      { yPercent: 0, rotationX: 0, scale: 1, duration: R ? 0.01 : 0.95, ease: 'power3.out' }, 9.75)
    .fromTo(['#work .top', '#rdots', '#rinfo'], { autoAlpha: 0, y: R ? 0 : 16 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.06, ease: 'power2.out' }, 10.2)
    .fromTo(mq, { enter: 0 }, { enter: 1, duration: 0.02, onUpdate: renderMq }, 10.62)
    .to(canvas, { autoAlpha: 0, duration: 0.02 }, 10.64)
    .addLabel('work', 10.75)
    .to({}, { duration: 0.8 }, 10.75)
    .to({}, { duration: 0.2 });
  words(0, false);
  expose('__tl', tl);
}
function jumpTo(label: string) {
  const st = tl?.scrollTrigger; if (!st) return;
  if (intro && intro.progress() < 1) intro.progress(1);
  scroller.scrollTo({ top: st.labelToScroll(label), behavior: reduce.matches ? 'auto' : 'smooth' });
}
document.querySelectorAll<HTMLAnchorElement>('[data-jump]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); jumpTo(a.dataset.jump!); }));
document.querySelector('.skip')?.addEventListener('click', e => { e.preventDefault(); jumpTo('work'); });
boot().then(() => {
  if (location.hash === '#work') requestAnimationFrame(() => { if (intro) intro.progress(1); const st = tl?.scrollTrigger; if (st) scroller.scrollTop = st.labelToScroll('work') + 4; });
});
reduce.addEventListener('change', camera);
expose('__prog', prog);
