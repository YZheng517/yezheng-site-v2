// @ts-nocheck
// Highlights · Reel (D-038): one project at a time on a curved reel, neighbours bending away on both sides.
// Each project plays a 7-second loop of how its stack fits together; the plane flies across on a switch.
// Lives inside #work on the home page: it only listens and animates while the section is on screen.

export function createReel(root: HTMLElement, base: string) {
  const items = [
    { k: 'AI agent · BMO · Personalization', title: 'Campaign reviews, standardized by an agent',
      p: 'A Copilot agent that gives product owners one automated, consistent review of every personalization campaign. The entire personalization product owner team now uses it: reviews take 5–10 minutes instead of about 30.',
      t: ['Copilot agent', 'Knowledge grounding', 'Review standard', 'Team rollout'], href: `${base}work/review-agent/`, s: 'Every campaign gets the same review, in 5–10 minutes instead of 30.' },
    { k: 'AI agent · Freelance · Google Ads', title: 'Google Ads reviews that know the business',
      p: 'My own MCP server connects Google Ads to a Claude agent. Its skills hold each client\u2019s goals and rules, so every recurring review checks the account against what the business needs.',
      t: ['MCP server', 'Claude skills', 'Google Ads API', 'Recurring reviews'], href: '', s: 'Each client\u2019s goals and rules, built into every weekly review.' },
    { k: 'Hackathon · 2nd place', title: 'A client-facing agent that sets up money rules',
      p: 'Built at a bank hackathon: a customer-facing agent that combines the bank\u2019s own data with what the client asks for, and turns it into financial rules they can switch on.',
      t: ['Client-facing agent', 'Internal data', 'Financial rules', 'Pitch'], href: '', s: 'A client\u2019s goal plus the bank\u2019s data, turned into a rule they can switch on.' },
  ];
  // appear-at-N% keyframes; everything fades out at the end of the 7 s loop
  let css = '';
  for (let n = 0; n <= 90; n++) { const m = Math.round(n * 0.68); css += `@keyframes ap${n}{0%,${m}%{opacity:0;transform:translateY(1cqw) scale(.94)}${m + 4}%,93%{opacity:1;transform:none}98%,100%{opacity:0}}`; }
  css += '@keyframes apdots{0%,15%{opacity:0}18%,29%{opacity:1}32%,100%{opacity:0}}';
  for (let n = 0; n < 10; n++) css += `@keyframes ap0${n}{0%,${n}%{opacity:0;transform:translateY(1cqw)}${n + 4}%,93%{opacity:1;transform:none}98%,100%{opacity:0}}`;
  document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);

  const q = (id) => root.querySelector('#' + id);
  const stage = q('rstage'), ring = q('ring'), plane = q('rplane') as HTMLImageElement, info = q('rinfo'), count = q('rcount'), trail = q('rtrail');
  const panels = [...ring.querySelectorAll('.panel')], scenes = panels.map(p => p.querySelector('.scene')), N = panels.length;
  // light moving across a card as it turns; a soft contact shadow under the front card
  const sheens = panels.map(p => { const e = document.createElement('div'); e.className = 'sheen'; e.setAttribute('aria-hidden', 'true'); p.appendChild(e); return e; });
  const floor = document.createElement('div'); floor.className = 'rfloor'; floor.setAttribute('aria-hidden', 'true'); ring.insertBefore(floor, ring.firstChild);
  const K = 8, STEP = 2.5; let sheetReady = false;
  const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let W = 600, R = 1200, P = 870, TH = 0.5, cy = 300;
  let active = false, enter = 0;

  // Layout: section header on top, the reel in the middle third, the caption below, room around all three.
  function size() {
    const vw = root.clientWidth || innerWidth, vh = root.clientHeight || innerHeight, narrow = vw < 760;
    const head = q('rhead');
    const headBottom = head ? head.offsetTop + head.offsetHeight : (narrow ? 130 : 170);
    const capH = narrow ? 200 : 190;               // caption block under the card
    const cardH = narrow ? Math.min(vw * 0.82 * 0.625, vh * 0.3) : Math.min(vh * 0.34, vw * 0.4 * 0.625);
    W = Math.max(200, cardH / 0.625);
    // a gentler curve than before: side cards recede and only show their inner edge
    R = W * 2.6; P = W * 2.1; TH = (W * 1.32) / R;
    const free = vh - headBottom - capH - (narrow ? 24 : 40);
    const gapTop = Math.max(narrow ? 44 : 56, (free - W * 0.625) / 2 + (narrow ? 10 : 16));
    cy = headBottom + gapTop + W * 0.3125;
    stage.style.height = (cy + W * 0.4) + 'px';
    root.style.setProperty('--W', W + 'px');
    root.style.setProperty('--P', P + 'px');
    root.style.setProperty('--cy', cy + 'px');
    root.style.setProperty('--it', (cy + W * 0.3125 + (narrow ? 40 : 52)) + 'px');
    shown = -1;
  }
  let cur = 0, target = 0, shown = -1, flight = null, everFlew = false, tween = null;
  const mod = (a, n) => ((a % n) + n) % n;
  const rnd = (a => () => (a = (a * 16807) % 2147483647) / 2147483647)(7);
  const stars = (n, a) => Array.from({ length: n }, () => `${Math.round(rnd() * 2000)}px ${Math.round(rnd() * 1200)}px 0 rgba(239,233,220,${(a * (0.4 + rnd() * 0.6)).toFixed(2)})`).join(',');
  q('rst1').style.boxShadow = stars(140, .55); q('rst2').style.boxShadow = stars(26, .8);

  // cursor follower: a soft disc that trails the pointer over the reel
  const cursorEl = q('rcursor'), cursorTxt = q('rcursorTxt');
  let cx = 0, cy2 = 0, tcx = 0, tcy = 0;
  addEventListener('pointermove', e => {
    tcx = e.clientX; tcy = e.clientY;
    if (!active) { cursorEl.classList.remove('on'); return; }
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const panel = el && el.closest && el.closest('.panel');
    // the disc says what a click does: open the front card, or bring a side card forward
    let label = '', side = false;
    if (panel && !drag) {
      const i = panels.indexOf(panel), d = mod(i - cur + N / 2, N) - N / 2;
      if (Math.abs(d) > 0.5) { label = d > 0 ? 'Next' : 'Prev'; side = true; }
      else label = items[mod(Math.round(cur), N)].href ? 'Open' : 'Details';
    } else if (drag) label = 'Drag';
    const over = !!label;
    if (label && cursorTxt.textContent !== label) cursorTxt.textContent = label;
    cursorEl.classList.toggle('side', side);
    cursorEl.classList.toggle('on', fine && over && !reduceMq.matches);
  });
  document.addEventListener('pointerleave', () => cursorEl.classList.remove('on'));
  addEventListener('pointerdown', () => cursorEl.classList.add('down'));
  addEventListener('pointerup', () => cursorEl.classList.remove('down'));

  const easeIO = k => k < .5 ? 4 * k ** 3 : 1 - Math.pow(-2 * k + 2, 3) / 2; // easeInOutCubic: no snap in the middle
  const easeOut = k => 1 - Math.pow(1 - k, 4);
  const PW = 64, PH = 32, FLY = 1500;
  // the plane parks above the top-left corner of the front panel; on a switch it flies across, trail behind it
  let park = -1, trailFade = 0, trailFrom = 0, trailTo = 0;
  const parkY = () => -W * 0.3125 - 40;
  function place(now) {
    const t = now / 1000;
    panels.forEach((el, i) => {
      const d = mod(i - cur + N / 2, N) - N / 2;
      const a = Math.min(1, Math.abs(d));
      el.style.transform = `perspective(${P}px) translateZ(${R}px) rotateY(${-d * TH}rad) translateZ(${-R}px) scale(${1 - a * 0.16})`;
      el.style.opacity = Math.abs(d) > 1.25 ? '0' : String(1 - Math.max(0, Math.abs(d) - 0.6) * 0.6);
      el.style.filter = `brightness(${1 - a * 0.62}) saturate(${1 - a * 0.45})`;
      el.style.zIndex = String(10 - Math.round(Math.abs(d) * 3));
      // the card's shadow and the light on it follow its angle; side cards show a little more of the scene behind the frame
      const sd = Math.max(-1.2, Math.min(1.2, d));
      el.style.boxShadow = `${(14 - sd * 18).toFixed(1)}px ${(16 - a * 4).toFixed(1)}px 0 rgba(3,5,22,${(0.55 - a * 0.15).toFixed(2)}), 0 ${(40 - a * 12).toFixed(0)}px 80px -20px rgba(0,0,0,${(0.55 - a * 0.2).toFixed(2)})`;
      scenes[i].style.transform = a > 0.001 ? `translateX(${(-sd * 3.5).toFixed(2)}%) scale(${(1 + a * 0.07).toFixed(3)})` : '';
      sheens[i].style.opacity = (Math.min(1, a * 1.6) * 0.55).toFixed(3);
      sheens[i].style.backgroundPosition = `${(50 + sd * 55).toFixed(1)}% 0`;
      scenes[i].classList.toggle('paused', !active || Math.abs(d) > 0.5);
    });
    { const sp = tween ? Math.abs(tween.to - cur) : 0; floor.style.opacity = (0.75 - Math.min(0.35, sp * 0.5)).toFixed(2); floor.style.transform = `translate(-50%, ${(W * 0.3125 + 18).toFixed(0)}px) scaleX(${(1 + Math.min(0.25, sp * 0.3)).toFixed(3)})`; floor.style.width = (W * 1.05) + 'px'; }
    if (active) {
    q('rst1').style.transform = `translate(${-(t * 2.2) % 2000}px,0)`;
    q('rst2').style.transform = `translate(${-(t * 4) % 2000}px,0)`;
    cx += (tcx - cx) * 0.16; cy2 += (tcy - cy2) * 0.16;
    cursorEl.style.left = cx + 'px'; cursorEl.style.top = cy2 + 'px';
    }
    const y0 = parkY(), L = -W / 2 + 8, Rr = W / 2 - PW - 8;
    let x, y = y0, face = park;
    let scale = 1, pitch = 0;
    if (flight) {
      const k = Math.min(1, (now - flight.t0) / FLY);
      const from = flight.dir > 0 ? -W / 2 - 110 : W / 2 + 46, to = flight.dir > 0 ? Rr : L;
      // the plane swoops down towards the camera over the cards, then climbs back to its spot
      const pos = k2 => [from + (to - from) * easeIO(k2), y0 + Math.sin(k2 * Math.PI) * 26];
      [x, y] = pos(k); const [x2, y2] = pos(Math.min(1, k + 0.01));
      // pitch from the path: positive = nose up
      const slope = Math.atan2(-(y2 - y), Math.abs(x2 - x) + 1e-3) * 180 / Math.PI;
      pitch = Math.max(-20, Math.min(20, slope));
      scale = 1 + 0.5 * Math.sin(Math.PI * k);
      face = flight.dir;
      trailFrom = flight.dir > 0 ? Math.max(-W / 2, from) : Math.min(W / 2, from + PW); trailTo = flight.dir > 0 ? x : x + PW; trailFade = 1;
    } else {
      x = park > 0 ? Rr : L;
      if (!everFlew) { x = L; face = 1; }
      // a slow bob, nose rising and falling with it
      const bob = reduceMq.matches || enter < 1 ? 0 : Math.sin(t * 2 * Math.PI / 3.4);
      y = y0 + bob * 2.5; pitch = -Math.cos(t * 2 * Math.PI / 3.4) * (bob === 0 ? 0 : 1.6);
      trailFade = Math.max(0, trailFade - 0.02);
    }
    const fi = Math.max(-K, Math.min(K, Math.round(pitch / STEP)));
    const rest = pitch - fi * STEP; // the remainder is a small screen rotation between frames
    if (sheetReady) {
      plane.style.backgroundPosition = `${-(fi + K) * PW}px ${face > 0 ? 0 : -PH}px`;
      plane.style.transform = `translate(${x}px,${y}px) rotate(${(-rest * face).toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    } else {
      plane.style.transform = `translate(${x}px,${y}px) rotate(${(-pitch * face).toFixed(2)}deg) scaleX(${face}) scale(${scale.toFixed(3)})`;
    }
    plane.style.opacity = enter > 0.5 ? '1' : '0';
    const lft = Math.min(trailFrom, trailTo), wdt = Math.abs(trailTo - trailFrom);
    trail.style.transform = `translate(${lft}px,${y0 + PH / 2}px)`; trail.style.width = wdt + 'px'; trail.style.opacity = String(trailFade * 0.9);
  }
  function setInfo() {
    const i = mod(Math.round(cur), N);
    if (i === shown) return; shown = i; const it = items[i];
    count.textContent = `0${i + 1} / 0${N}`;
    root.querySelectorAll('#rdots button').forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-selected', String(k === i)); });
    const words = it.title.split(' ').map((w, n) => `<span class="rw" style="animation-delay:${120 + n * 55}ms">${w}</span>`).join(' ');
    const fd = d => reduceMq.matches ? '' : ` style="animation-delay:${d}ms"`;
    info.classList.remove('open'); lift(false);
    info.innerHTML = `<div class="k fade"${fd(40)}>${it.k}</div><h3 class="d">${words}</h3><p class="short fade"${fd(340)}>${it.s}</p>
      <div class="row fade"${fd(440)}><button class="more" type="button" aria-expanded="false" aria-controls="rdet">Details <span aria-hidden="true">+</span></button>${it.href ? `<a class="cta" href="${it.href}">Case study</a>` : `<span class="cta" aria-disabled="true">Case study soon</span>`}</div>
      <div class="det" id="rdet"><div><p>${it.p}</p><div class="chips">${it.t.map(x => `<span>${x}</span>`).join('')}</div></div></div>`;
    const mb = info.querySelector('.more');
    mb.onclick = () => { const o = info.classList.toggle('open'); mb.setAttribute('aria-expanded', String(o)); mb.lastChild.textContent = o ? '−' : '+'; lift(o); };
  }
  function lift(open) {
    if (!open) { root.style.setProperty('--lift', '0px'); return; }
    const inner = info.querySelector('.det>div'), extra = inner ? inner.scrollHeight + 16 : 0;
    const rb = root.getBoundingClientRect();
    const bottom = info.getBoundingClientRect().bottom - rb.top + parseFloat(getComputedStyle(root).getPropertyValue('--lift') || '0') + extra;
    root.style.setProperty('--lift', Math.max(0, bottom - root.clientHeight + 24) + 'px');
  }
  function go(dir) {
    target = Math.round(target) + dir; everFlew = true; park = dir;
    tween = { from: cur, to: target, t0: performance.now(), dur: reduceMq.matches ? 1 : 1350 };
    if (!reduceMq.matches) flight = { t0: performance.now(), dir };
  }
  root.querySelectorAll('#rdots button').forEach((b, k) => b.addEventListener('click', () => { const d = Math.round(mod(k - cur + N / 2, N) - N / 2); if (d) go(d); }));
  q('rpv').addEventListener('click', () => go(-1)); q('rnx').addEventListener('click', () => go(1));
  addEventListener('keydown', e => { if (!active) return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
  // vertical wheel keeps scrolling the page; a sideways swipe on a trackpad switches projects
  let wl = 0;
  addEventListener('wheel', e => { if (!active || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 8 || performance.now() < wl) return; go(Math.sign(e.deltaX)); wl = performance.now() + 650; }, { passive: true });
  let drag = null;
  stage.addEventListener('pointerdown', e => { if (!active) return; drag = { x: e.clientX, moved: false, start: Math.round(cur), vx: 0, lx: e.clientX, lt: performance.now() }; stage.classList.add('drag'); });
  addEventListener('pointermove', e => { if (!drag) return; const nt = performance.now(), dtm = Math.max(1, nt - drag.lt); drag.vx = drag.vx * 0.6 + ((e.clientX - drag.lx) / dtm) * 0.4; drag.lx = e.clientX; drag.lt = nt; const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) drag.moved = true; tween = null; cur = drag.start - dx / (W * 1.1) * (1 - Math.min(.5, Math.abs(dx) / (W * 3))); });
  const endDrag = e => {
    if (!drag) return; stage.classList.remove('drag');
    const moved = drag.moved, dx = e.clientX - drag.x, start = drag.start, vx = drag.vx; drag = null;
    if (moved) {
      // where the reel would coast to with the release speed decides the card; it never skips more than one
      const coast = dx + vx * 220;
      const dir = Math.abs(coast) > W * 0.18 ? -Math.sign(coast) : 0;
      target = Math.round(start);
      if (dir) { target = start + dir; everFlew = true; park = dir; tween = { from: cur, to: target, t0: performance.now(), dur: 900, ease: 'out' }; if (!reduceMq.matches) flight = { t0: performance.now() - FLY * 0.25, dir }; }
      else tween = { from: cur, to: target, t0: performance.now(), dur: 700, ease: 'out' };
      return;
    }
    const el = e.target.closest && e.target.closest('.panel'); if (!el) return;
    const i = panels.indexOf(el), d = mod(i - cur + N / 2, N) - N / 2;
    if (Math.abs(d) > 0.5) { go(Math.sign(d)); return; }
    // a click on the front card opens its case study, or the details when there is none yet
    const it = items[mod(Math.round(cur), N)];
    if (it.href) location.href = it.href;
    else (info.querySelector('.more') as HTMLButtonElement | null)?.click();
  };
  addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
  panels.forEach((el, i) => el.addEventListener('focus', () => { const d = Math.round(mod(i - cur + N / 2, N) - N / 2); if (d) go(d); }));

  function frame(now) {
    if (tween && !drag) { const k = Math.min(1, (now - tween.t0) / tween.dur); cur = tween.from + (tween.to - tween.from) * (tween.ease === 'out' ? easeOut(k) : easeIO(k)); if (k >= 1) tween = null; }
    if (flight && now - flight.t0 > FLY) flight = null;
    place(now); setInfo();
    requestAnimationFrame(frame);
  }
  new ResizeObserver(() => { size(); place(performance.now()); }).observe(root);
  size(); setInfo(); place(performance.now()); requestAnimationFrame(frame);

  return {
    setActive(a: boolean) { active = a; if (!a) cursorEl.classList.remove('on'); },
    setEnter(e: number) { enter = e; place(performance.now()); },
    setPlaneSheet(src: string) {
      plane.style.backgroundImage = `url(${src})`; plane.style.backgroundSize = `${(2 * K + 1) * PW}px ${2 * PH}px`; sheetReady = true;
    },
    sheetSpec: { w: PW, h: PH, K, STEP },
    // where the parked plane's centre sits, in the coordinates of `rel`
    handoff(rel: HTMLElement) {
      const r = root.getBoundingClientRect(), s = rel.getBoundingClientRect();
      return { x: r.left - s.left + root.clientWidth / 2 + (-W / 2 + 8) + PW / 2, y: r.top - s.top + cy + parkY() + PH / 2, len: 60 };
    },
  };
}
