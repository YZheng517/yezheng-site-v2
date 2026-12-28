// The one-take camera: a single WebGL scene that carries the plane from the hero window,
// through the sky and down onto a particle Earth, along the route, and up into Highlights.
// Everything is a pure function of a few progress values, so scrolling backwards replays it exactly.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createPlane } from './plane';
import { createGlobe, llToVec, R } from './globe3d';

export interface WorldState {
  intro: number;  // 0 → 1, time-based take-off from the period
  hero: number;   // 0 → 1, camera closes in on the plane, the room passes by
  dive: number;   // 0 → 1, the plane climbs away and comes down onto the globe
  route: number;  // 0 → 4, along the route
  lift: number;   // 0 → 1, off the globe and into Highlights
}

export interface ScreenInfo {
  w: number; h: number;
  period: { x: number; y: number };
  art: (fx: number, fy: number) => { x: number; y: number }; // illustration fractions → stage px
  portrait: boolean;
  handoff: () => { x: number; y: number; len: number }; // where the Highlights plane sits
  textLeft: boolean; // route words on the left (wide screens)
}

const FOV = 32;
const MAP_PX = 62; // the plane's length on screen while it flies over the map
const v3 = () => new THREE.Vector3();
const smooth = (a: number, b: number, x: number) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeInOut = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const bez = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, t: number, out: THREE.Vector3) => {
  const u = 1 - t;
  return out.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
};

export async function createWorld(canvas: HTMLCanvasElement, landUrl: string, cities: [number, number, number][], stops: [number, number][]) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  renderer.autoClear = false;
  const scene = new THREE.Scene();
  // the plane is drawn in its own pass, on top of the Earth, so it never dips into the ground
  const planeScene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  planeScene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  planeScene.environmentIntensity = 0.3;
  const hemi = new THREE.HemisphereLight('#9db6ff', '#2a1440', 0.9);
  const key = new THREE.DirectionalLight('#dfe6ff', 2.3);
  const warm = new THREE.DirectionalLight('#ffb070', 1.5);
  const rim = new THREE.DirectionalLight('#9fc2ff', 2.6);
  planeScene.add(hemi, key, warm, rim, key.target, warm.target, rim.target);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 6000);
  const plane = createPlane();
  planeScene.add(plane.root);
  const globe = await createGlobe(landUrl, cities, stops);
  scene.add(globe.group);

  // ---- where things live ----
  // The hero is filmed from high above Changzhou, looking east, with the globe hidden.
  const c0 = llToVec(stops[0][0], stops[0][1], 1);
  const north0 = new THREE.Vector3(0, 1, 0).projectOnPlane(c0).normalize();
  const east0 = new THREE.Vector3().crossVectors(north0, c0).normalize();
  const heroCamPos = c0.clone().multiplyScalar(R + 70);
  const heroQuat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(heroCamPos, heroCamPos.clone().add(east0), c0));
  const heroMat = new THREE.Matrix4().compose(heroCamPos, heroQuat, new THREE.Vector3(1, 1, 1));
  const toWorld = (local: THREE.Vector3, out = v3()) => out.copy(local).applyMatrix4(heroMat);
  const dirWorld = (local: THREE.Vector3, out = v3()) => out.copy(local).applyQuaternion(heroQuat);

  // ---- dotted trail behind the plane (the site's motif), in world space ----
  const TRAIL = 220;
  const trailPos = new Float32Array(TRAIL * 3), trailAge = new Float32Array(TRAIL);
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  tg.setAttribute('aAge', new THREE.BufferAttribute(trailAge, 1));
  const trailMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uPx: { value: 800 }, uSize: { value: 0.07 }, uOpacity: { value: 1 } },
    vertexShader: `attribute float aAge; uniform float uPx; uniform float uSize; varying float vA;
      void main(){ vA = aAge; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = clamp(uSize*uPx/-mv.z, 1.5, 9.0); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uOpacity; varying float vA; void main(){ vec2 p=gl_PointCoord-0.5; float a = smoothstep(0.5,0.3,length(p)) * vA * uOpacity; if(a<0.01) discard; gl_FragColor = vec4(0.94,0.91,0.86,a*0.85); }`,
  });
  const trail = new THREE.Points(tg, trailMat);
  trail.frustumCulled = false;
  scene.add(trail);

  // ---- motes: little squares the camera flies through between scenes ----
  const MOTES = 380, mp: number[] = [], mr: number[] = [];
  const moteMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uPx: { value: 800 }, uOpacity: { value: 0 } },
    vertexShader: `attribute float aRnd; uniform float uPx; varying float vR; varying float vD;
      void main(){ vR=aRnd; vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_PointSize = clamp((0.08+aRnd*aRnd*0.22)*uPx/-mv.z, 1.0, 7.0); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uOpacity; varying float vR; varying float vD;
      void main(){ vec2 q = abs(gl_PointCoord-0.5)*2.0; float a = 1.0 - smoothstep(0.8,1.0,max(q.x,q.y));
        a *= smoothstep(0.5, 6.0, vD) * smoothstep(420.0, 120.0, vD) * uOpacity;
        vec3 c = vR < 0.9 ? vec3(0.94,0.91,0.86) : vec3(0.94,0.68,0.47);
        if (a < 0.01) discard; gl_FragColor = vec4(c, a*0.85); }`,
  });
  const moteGeo = new THREE.BufferGeometry();
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  scene.add(motes);
  // streaks: each mote is drawn stretched back along the camera's travel, so speed reads as motion blur
  const streakGeo = new THREE.BufferGeometry();
  const streakMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uOpacity: { value: 0 } },
    vertexShader: `attribute float aT; varying float vT; varying float vD; void main(){ vT=aT; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uOpacity; varying float vT; varying float vD; void main(){ float a = (1.0-vT) * smoothstep(0.5,6.0,vD) * smoothstep(420.0,120.0,vD) * uOpacity * 0.55; if(a<0.01) discard; gl_FragColor = vec4(0.94,0.91,0.86,a); }`,
  });
  const streaks = new THREE.LineSegments(streakGeo, streakMat);
  streaks.frustumCulled = false;
  scene.add(streaks);
  let streakPos = new Float32Array(0);
  const lastCam = new THREE.Vector3(); let haveLast = false;

  // a soft shadow on the ground under the plane, so it reads against the land dots
  const shadowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(4,8,40,0.85)'); gr.addColorStop(0.5, 'rgba(4,8,40,0.45)'); gr.addColorStop(1, 'rgba(4,8,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0 }));
  shadow.renderOrder = 3; (window as any).__shadow = shadow;
  scene.add(shadow);

  // ---- state that depends on the screen ----
  let S: ScreenInfo | null = null;
  let f = 800; // focal length in px
  let introCurve: THREE.CatmullRomCurve3 | null = null;
  let introScale: number[] = [];
  let restFrac = 0.9;
  const REST_D = 12.5;
  const heroFly = new THREE.Vector3(1.0, 0.8, -0.9);
  const heroEnd = { pos: v3(), quat: new THREE.Quaternion(), camLocal: v3() };

  function screenToLocal(x: number, y: number, d: number, out = v3()) {
    return out.set((x - S!.w / 2) * d / f, -(y - S!.h / 2) * d / f, -d);
  }
  function localToScreen(p: THREE.Vector3) {
    return { x: S!.w / 2 + p.x * f / -p.z, y: S!.h / 2 - p.y * f / -p.z };
  }

  function buildIntro() {
    const s = S!;
    // one continuous sweep: off the period, out to the right and round, settling in the middle of the window.
    // Drawn as a single cubic on screen (no corners, no straight runs); the plane is farther away mid-arc.
    const P0 = { x: s.period.x, y: s.period.y };
    const P3 = s.portrait ? { x: s.w * 0.58, y: s.h * 0.34 } : s.art(0.60, 0.56);
    const ux = s.portrait ? s.w : s.art(1, 0).x - s.art(0, 0).x, uy = s.portrait ? s.h : s.art(0, 1).y - s.art(0, 0).y;
    const C1 = s.portrait ? { x: P0.x + 0.16 * ux, y: P0.y - 0.30 * uy } : { x: P0.x + 0.27 * ux, y: P0.y - 0.01 * uy };
    const C2 = s.portrait ? { x: P3.x + 0.46 * ux, y: P3.y - 0.02 * uy } : { x: P3.x + 0.36 * ux, y: P3.y + 0.06 * uy };
    const cub = (t: number, a: number, b: number, c: number, d: number) => { const m = 1 - t; return m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c + t * t * t * d; };
    const SN = 14;
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= SN; i++) {
      const t = i / SN;
      const d = THREE.MathUtils.lerp(13, REST_D, t) + (s.portrait ? 6 : 9) * Math.sin(Math.PI * t) ** 2;
      pts.push([cub(t, P0.x, C1.x, C2.x, P3.x), cub(t, P0.y, C1.y, C2.y, P3.y), d]);
    }
    const local = pts.map(([x, y, d]) => screenToLocal(x, y, d));
    // a short run past the rest point along the arc's own heading on screen (same depth), so the plane arrives without a kink
    const last = local[local.length - 1];
    const tx = P3.x - C2.x, ty = P3.y - C2.y, tl = Math.hypot(tx, ty) || 1;
    const ext = screenToLocal(P3.x + tx / tl * 60, P3.y + ty / tl * 60, REST_D);
    const endDir = ext.clone().sub(last).normalize();
    heroFly.set(endDir.x * 1.1, Math.max(0.1, endDir.y) + 0.45, -0.9).normalize().multiplyScalar(1.55);
    local.push(ext);
    introCurve = new THREE.CatmullRomCurve3(local, false, 'centripetal', 0.5);
    introScale = [0.1, 1];
    // arc-length fraction where the curve passes the rest point
    let best = 1e9; restFrac = 0.9;
    for (let i = 0; i <= 600; i++) { const q = introCurve.getPointAt(i / 600); const d = q.distanceTo(last); if (d < best) { best = d; restFrac = i / 600; } }
    buildScreenPacing();
    buildHeadings();
  }

  // ---- plane orientation from motion: nose along the path, lift tilted into the turn ----
  const _f = v3(), _u = v3(), _x = v3(), _a = v3(), _m = new THREE.Matrix4();
  function orient(prev: THREE.Vector3, cur: THREE.Vector3, next: THREE.Vector3, upHint: THREE.Vector3, gScale: number, out: THREE.Quaternion) {
    _f.subVectors(next, prev).normalize();
    // centripetal acceleration (second difference)
    _a.copy(next).add(prev).addScaledVector(cur, -2);
    const along = _a.dot(_f); _a.addScaledVector(_f, -along);
    _u.copy(upHint).multiplyScalar(gScale).add(_a).normalize();
    _u.addScaledVector(_f, -_u.dot(_f)).normalize();
    // never bank more than ~45° away from the hint's up
    const h0 = _x.copy(upHint).addScaledVector(_f, -upHint.dot(_f)).normalize();
    const ang = Math.acos(THREE.MathUtils.clamp(_u.dot(h0), -1, 1));
    if (ang > 0.6) { const t = 0.6 / ang; _u.lerp(h0, 1 - t).normalize(); _u.addScaledVector(_f, -_u.dot(_f)).normalize(); }
    _x.crossVectors(_u, _f).normalize();
    _m.makeBasis(_x, _u, _f);
    return out.setFromRotationMatrix(_m);
  }

  // ---- per-state solve ----
  const P = v3(), Pp = v3(), Pn = v3(), Q = new THREE.Quaternion(), tmp = v3(), tmp2 = v3(), upW = v3();
  const camPos = v3(), camQuat = new THREE.Quaternion(), look = v3();
  let planeScale = 1, globeOp = 0, moteOp = 0, trailOp = 1, viewShift = 0;

  // the take-off is paced by distance on screen, so the plane never races along one stretch and crawls along another
  const S_N = 480; const sCum = new Float32Array(S_N + 1); let paced = false;
  function buildScreenPacing() {
    const q = v3(); let prev = null as null | { x: number; y: number }; let acc = 0;
    for (let i = 0; i <= S_N; i++) {
      introCurve!.getPointAt(i / S_N * restFrac, q); const sp = localToScreen(q);
      if (prev) acc += Math.hypot(sp.x - prev.x, sp.y - prev.y);
      sCum[i] = acc; prev = sp;
    }
    paced = acc > 20;
    for (let i = 0; i <= S_N; i++) sCum[i] = paced ? sCum[i] / acc : i / S_N;
  }
  function introAt(t: number, out: THREE.Vector3) {
    if (!paced && S) buildScreenPacing();
    const x = THREE.MathUtils.clamp(t, 0, 1);
    let lo = 0, hi = S_N;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sCum[m] < x) lo = m; else hi = m; }
    const f2 = sCum[hi] > sCum[lo] ? (x - sCum[lo]) / (sCum[hi] - sCum[lo]) : 0;
    return introCurve!.getPointAt(((lo + f2) / S_N) * restFrac, out);
  }
  // Screen heading along the intro path, unwrapped so it never jumps by 2π.
  const TH_N = 240;
  let thTable = new Float32Array(TH_N + 1), rateTable = new Float32Array(TH_N + 1);
  function buildHeadings() {
    let prev = 0;
    const a = v3(), b = v3();
    for (let i = 0; i <= TH_N; i++) {
      const k = i / TH_N;
      introAt(Math.max(0, k - 0.01), a); introAt(Math.min(1, k + 0.01), b);
      if (k >= 0.999) { introAt(0.985, a); b.copy(introCurve!.getPointAt(Math.min(1, restFrac + 0.03))); }
      const sa = localToScreen(a), sb = localToScreen(b);
      let th = Math.atan2(-(sb.y - sa.y), sb.x - sa.x);
      if (i) { while (th - prev > Math.PI) th -= 2 * Math.PI; while (th - prev < -Math.PI) th += 2 * Math.PI; }
      thTable[i] = th; prev = th;
    }
    for (let i = 0; i <= TH_N; i++) {
      const i0 = Math.max(0, i - 4), i1 = Math.min(TH_N, i + 4);
      rateTable[i] = (thTable[i1] - thTable[i0]) / ((i1 - i0) / TH_N);
    }
    // where the heading points left: the plane faces left there, and yaws round (through a nose-on view) at each end
    k1 = 1; k2 = 0;
    for (let i = 0; i <= TH_N; i++) if (Math.cos(thTable[i]) < -0.05) { k1 = Math.min(k1, i / TH_N); k2 = Math.max(k2, i / TH_N); }
    // still heading left when it arrives: stay facing left (no yaw back at the end)
    if (k2 > 0.95) k2 = 2;
  }
  let k1 = 1, k2 = 0;
  const wrapPi = (x: number) => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));
  function facing(k: number) {
    if (k1 > k2) return 0;
    return Math.PI * smooth(k1 - 0.05, k1 + 0.07, k) * (1 - smooth(k2 - 0.07, k2 + 0.04, k));
  }
  const lerpTable = (t: Float32Array, k: number) => { const x = THREE.MathUtils.clamp(k, 0, 1) * TH_N, i = Math.floor(x), f2 = x - i; return i >= TH_N ? t[TH_N] : t[i] * (1 - f2) + t[i + 1] * f2; };
  const AX_Y = new THREE.Vector3(0, 1, 0), AX_Z = new THREE.Vector3(0, 0, 1);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), qd = new THREE.Quaternion();
  /** Orientation for a plane seen from the camera: θ = heading on screen, banked into the turn. When the heading
   *  reverses, the plane yaws round through a nose-on view instead of flipping over. */
  function screenPose(th: number, rate: number, chi: number, out: THREE.Quaternion) {
    // chi: 0 nose right … π nose left, π/2 nose towards us. alpha: tilt of the nose in the screen plane.
    const A = wrapPi(th), B = wrapPi(th - Math.PI), w = chi / Math.PI;
    const alpha = THREE.MathUtils.clamp(A * (1 - w) + B * w, -1.2, 1.2);
    const bank = THREE.MathUtils.clamp(-rate * 0.16, -0.55, 0.55);
    qa.setFromAxisAngle(AX_Z, alpha);           // tilt in the screen plane
    qb.setFromAxisAngle(AX_Y, -chi);            // yaw round, through the camera
    qc.setFromAxisAngle(AX_Y, Math.PI / 2);     // model nose (+Z) → screen right (+X)
    qd.setFromAxisAngle(AX_Z, bank);            // roll about the nose
    return out.copy(qa).multiply(qb).multiply(qc).multiply(qd);
  }
  function introPose(u: number, time: number) {
    // speed: accelerate off the period, cruise, then ease into the rest point
    const k = u <= 0 ? 0 : u >= 1 ? 1 : (u * u * (3 - 2 * u)) * 0.55 + u * 0.45;
    introAt(k, P);
    // gentle life at rest: a slow bob and sway
    const rest = smooth(0.85, 1, u);
    const bob = Math.sin(time * 1.3) * 0.05 * rest, sway = Math.sin(time * 0.7) * 0.04 * rest;
    P.y += bob; P.x += sway * 0.5;
    const th = lerpTable(thTable, k), rate = lerpTable(rateTable, k) * (1 - rest);
    screenPose(th + Math.sin(time * 0.9) * 0.03 * rest, rate + Math.sin(time * 0.7 + 0.6) * 0.6 * rest, facing(k), Q);
    planeScale = THREE.MathUtils.lerp(0.1, 1, smooth(0, 0.22, u));
  }

  let state: WorldState = { intro: 0, hero: 0, dive: 0, route: 0, lift: 0 };
  let time = 0;
  // camera displacement in the hero's local frame (for the DOM layers to match)
  const heroDelta = v3();

  function solve() {
    if (!S || !introCurve) return;
    const { intro, hero, dive, route, lift } = state;
    // --- hero: the plane cruising in the window, the camera closing in ---
    introPose(intro, time);
    const restLocal = P.clone(), restQ = Q.clone();
    // the plane keeps flying up and to the right while the camera catches up
    const hk = easeInOut(hero);
    const fly = heroFly.clone().multiplyScalar(3.6 * hk);
    const planeLocal = restLocal.clone().add(fly);
    // bank into a gentle right turn towards the city as we close in
    const heroQ = restQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08 * hk, -0.35 * hk, -0.22 * Math.sin(Math.PI * hero))));
    // camera: bring the plane to the middle of the frame, 7 units away
    const target = { x: S.w * (S.portrait ? 0.5 : 0.52), y: S.h * 0.5 };
    // how close we get: the plane ends up about a third of the screen wide (a little more on phones)
    const endPx = S.portrait ? 0.46 * S.w : Math.min(0.32 * S.w, 0.62 * S.h);
    const Dc = 0.85 * f / endPx;
    const want = screenToLocal(target.x, target.y, Dc);
    const restScreen = localToScreen(restLocal);
    const from = screenToLocal(restScreen.x, restScreen.y, -restLocal.z); // == restLocal
    // camera displacement so that, seen from the camera, the plane slides from where it rests to the middle
    heroDelta.copy(planeLocal).sub(from.clone().lerp(want, hk));
    heroEnd.pos.copy(planeLocal); heroEnd.quat.copy(heroQ); heroEnd.camLocal.copy(heroDelta);

    let pw = toWorld(planeLocal, v3()), pq = new THREE.Quaternion().copy(heroQuat).multiply(heroQ);
    let cp = toWorld(heroDelta, v3()), cq = heroQuat.clone();
    planeScale *= THREE.MathUtils.lerp(1, 0.85, hk);
    trailOp = 1 - smooth(0.04, 0.3, hero);
    globeOp = 0; moteOp = 0; viewShift = 0;

    // --- dive: climb away, through the motes, and down onto Changzhou ---
    if (dive > 0) {
      const d = dive;
      const start = toWorld(planeLocal, v3());
      const hu = c0.clone();
      const heroNose = v3().set(0, 0, 1).applyQuaternion(pq); // where the plane is pointing as the dive begins
      const end = globe.routePoint(0, v3());
      const endN = end.clone().normalize();
      const orbit = orbitPose(0, v3(), new THREE.Quaternion());
      // the plane keeps its heading and climbs, then arcs round and comes down onto the start of the route
      const p1 = start.clone().addScaledVector(heroNose, 40).addScaledVector(hu, 10);
      const routeFwd = globe.routePoint(0.03, v3()).sub(end).normalize();
      const p2 = end.clone().addScaledVector(routeFwd, -95).addScaledVector(endN, 55);
      const pk = (d * d * (3 - 2 * d)) * 0.5 + d * 0.5;
      bez(start, p1, p2, end, pk, pw);
      const a = bez(start, p1, p2, end, Math.max(0, pk - 0.008), v3()), b = bez(start, p1, p2, end, Math.min(1, pk + 0.008), v3());
      if (pk >= 0.992) { a.copy(globe.routePoint(0, v3())); b.copy(globe.routePoint(0.02, v3())); }
      const upHint = hu.clone().lerp(pw.clone().normalize(), smooth(0.3, 0.85, d)).normalize();
      const flyQ = orient(a, pw, b, upHint, 0.02, new THREE.Quaternion());
      pq.slerp(flyQ, easeInOut(smooth(0.02, 0.5, d)));
      // camera: first a tracking shot that keeps pace beside the plane (the hero framing, carried along),
      // then it drifts round behind and above, then it rises into orbit
      const fwd = b.clone().sub(a).normalize();
      const side = v3().crossVectors(fwd, upHint).normalize();
      const heroCam = cp.clone();
      const off0 = heroCam.clone().sub(start);
      const CH = 7.0;
      const offB = v3().addScaledVector(fwd, -0.74).addScaledVector(upHint, 0.34).addScaledVector(side, -0.5).normalize();
      const sw = easeInOut(smooth(0.06, 0.58, d));
      // swing round the plane at a steady height (azimuth and elevation eased separately), never over the top of it
      const toAE = (v: THREE.Vector3) => { const n = v.clone().normalize(); return { az: Math.atan2(n.dot(side), n.dot(fwd)), el: Math.asin(THREE.MathUtils.clamp(n.dot(upHint), -1, 1)) }; };
      const A0 = toAE(off0), AB = toAE(offB);
      let dAz = AB.az - A0.az; if (dAz > Math.PI) dAz -= 2 * Math.PI; if (dAz < -Math.PI) dAz += 2 * Math.PI;
      const az = A0.az + dAz * sw, el = THREE.MathUtils.lerp(A0.el, AB.el, sw);
      const offDir = v3().addScaledVector(fwd, Math.cos(el) * Math.cos(az)).addScaledVector(side, Math.cos(el) * Math.sin(az)).addScaledVector(upHint, Math.sin(el)).normalize();
      const offLen = THREE.MathUtils.lerp(off0.length(), CH, sw);
      const e2 = easeInOut(smooth(0.4, 1, d));
      const follow = pw.clone().addScaledVector(offDir, offLen);
      cp.copy(follow).lerp(orbit.pos, e2);
      cq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(cp, pw, hu.clone().lerp(upHint, sw).normalize())).slerp(orbit.quat, e2);
      globeOp = smooth(0.42, 0.78, d);
      moteOp = smooth(0.12, 0.34, d) * (1 - smooth(0.55, 0.8, d));
      trailOp = 0;
      viewShift = smooth(0.6, 1, d);
      // the plane's size on screen stays continuous while the camera pulls out to the map
      const dist = cp.distanceTo(pw);
      const pxFollow = planeScale * f / offLen;
      const px = THREE.MathUtils.lerp(pxFollow, MAP_PX, smooth(0.4, 0.95, d));
      planeScale = px * dist / f;
    }

    // --- route: the camera rides along above the plane ---
    if (dive >= 1) {
      const r = route;
      globe.routePoint(r, pw);
      const a = globe.routePoint(Math.max(0, r - 0.006), v3()), b = globe.routePoint(Math.min(4, r + 0.006), v3());
      if (r >= 3.994) { a.copy(globe.routePoint(3.99, v3())); b.copy(pw).addScaledVector(pw.clone().sub(a), 1); }
      upW.copy(pw).normalize();
      orient(a, pw, b, upW, 0.004, pq);
      const o = orbitPose(r, cp, cq);
      cp.copy(o.pos); cq.copy(o.quat);
      globeOp = 1; viewShift = 1; trailOp = 0;
      planeScale = MAP_PX * cp.distanceTo(pw) / f;

      // --- lift: off the globe, up towards the camera, landing in Highlights ---
      if (lift > 0) {
        const L = lift;
        // the camera leans in towards Toronto
        const toronto = globe.stopsV[4];
        const o2pos = toronto.clone().multiplyScalar(R * 2.9).addScaledVector(new THREE.Vector3(0, -1, 0).projectOnPlane(toronto).normalize(), 30);
        const o2q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(o2pos, toronto.clone().multiplyScalar(R * 0.9), new THREE.Vector3(0, 1, 0)));
        const ck = easeInOut(smooth(0, 0.8, L));
        cp.lerp(o2pos, ck); cq.slerp(o2q, ck);
        cq.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.42 * easeInOut(smooth(0.1, 0.8, L))));
        viewShift = 1 - smooth(0.2, 0.7, L);
        // hand-off point in front of the camera where the Highlights plane sits
        camera.position.copy(cp); camera.quaternion.copy(cq); camera.updateMatrixWorld();
        const h = S.handoff();
        const D = 14;
        const tgt = screenToLocal(h.x, h.y, D).applyMatrix4(camera.matrixWorld);
        const camR = v3().set(1, 0, 0).applyQuaternion(cq), camU = v3().set(0, 1, 0).applyQuaternion(cq), camF = v3().set(0, 0, -1).applyQuaternion(cq);
        const start = globe.routePoint(4, v3());
        // keep the swing inside the frame on narrow screens
        const wide = Math.min(1, (S.w / S.h) * 0.9);
        const p1 = start.clone().addScaledVector(start.clone().normalize(), 40).addScaledVector(camU, 70).addScaledVector(camR, -4 * wide);
        const p2 = tgt.clone().addScaledVector(camF, 18).addScaledVector(camR, -9 * wide).addScaledVector(camU, -2);
        const pk = smooth(0.0, 0.9, L);
        bez(start, p1, p2, tgt, pk, pw);
        const a2 = bez(start, p1, p2, tgt, Math.max(0, pk - 0.01), v3()), b2 = bez(start, p1, p2, tgt, Math.min(1, pk + 0.01), v3());
        const flyQ = orient(a2, pw, b2, camU, 0.02, new THREE.Quaternion());
        // end: a clean side view, nose to the right, like the Highlights plane
        const sideQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(camF.clone().negate(), camU, camR));
        pq.slerp(flyQ, smooth(0.0, 0.25, L)).slerp(sideQ, easeInOut(smooth(0.5, 0.9, L)));
        // keep the plane's size on screen continuous: map size → a little bigger mid-flight → the Highlights size
        const px = THREE.MathUtils.lerp(MAP_PX, h.len, smooth(0.5, 0.9, L)) * (1 + 0.6 * Math.sin(Math.PI * smooth(0.05, 0.85, L)));
        planeScale = px * cp.distanceTo(pw) / f;
        globeOp = 1 - smooth(0.3, 0.62, L);
        moteOp = smooth(0.1, 0.25, L) * (1 - smooth(0.55, 0.8, L));
      }
    }

    plane.root.position.copy(pw); plane.root.quaternion.copy(pq); plane.root.scale.setScalar(planeScale);
    // shadow: straight below the plane on the surface, stretched along its heading
    {
      const n = pw.clone().normalize();
      shadow.position.copy(n).multiplyScalar(R * 1.004);
      const fwd = v3().set(0, 0, 1).applyQuaternion(pq).projectOnPlane(n).normalize();
      const side = v3().crossVectors(n, fwd);
      shadow.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, fwd, n));
      shadow.scale.set(planeScale * 1.4, planeScale * 1.6, 1);
      (shadow.material as THREE.MeshBasicMaterial).opacity = globeOp * 0.9 * (1 - smooth(R * 0.12, R * 0.4, pw.length() - R));
    }
    camera.position.copy(cp); camera.quaternion.copy(cq);
    camPos.copy(cp); camQuat.copy(cq);
    look.copy(pw);
  }

  // orbit camera that follows the plane, a little south and above, looking at the Earth's centre
  function orbitPose(r: number, outPos: THREE.Vector3, outQ: THREE.Quaternion) {
    const dir = globe.dirAt(Math.max(0, r - 0.02), v3());
    const north = new THREE.Vector3(0, 1, 0).projectOnPlane(dir).normalize();
    const pos = dir.clone().addScaledVector(north, -0.16).normalize().multiplyScalar(R * 3.75 * (S && S.portrait ? Math.max(1, (S.h / S.w) * 1.12) : 1));
    outPos.copy(pos);
    const up = north.clone();
    outQ.setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, dir.clone().multiplyScalar(R * 0.55), up));
    return { pos: outPos, quat: outQ };
  }

  function updateTrail(dt: number) {
    // the trail records where the plane has been while it is in the hero
    // the trail fades on its own, and much faster while the camera is moving through the scene
    const moved = Math.abs(state.hero - lastHero) + Math.abs(state.dive - lastDive); lastHero = state.hero; lastDive = state.dive;
    const decay = dt * (state.hero > 0.001 || state.dive > 0 ? 0.6 : 0.1) + moved * 3.2;
    for (let i = 0; i < TRAIL; i++) trailAge[i] = Math.max(0, trailAge[i] - decay);
    if (state.hero < 0.03 && state.dive === 0) {
      const p = plane.root.position;
      const lastI = (trailHead + TRAIL - 1) % TRAIL;
      const lx = trailPos[lastI * 3], ly = trailPos[lastI * 3 + 1], lz = trailPos[lastI * 3 + 2];
      const gap = 0.22 * Math.max(0.3, planeScale);
      const dist = Math.hypot(p.x - lx, p.y - ly, p.z - lz);
      if (dist > gap) {
        // write dots evenly between the last dot and the tail of the plane
        const tail = tmp2.set(0, 0, -0.5).applyQuaternion(plane.root.quaternion).multiplyScalar(planeScale).add(p);
        const n = Math.min(12, Math.floor(dist / gap));
        for (let k = 1; k <= n; k++) {
          const t = k / n;
          trailPos[trailHead * 3] = lx + (tail.x - lx) * t; trailPos[trailHead * 3 + 1] = ly + (tail.y - ly) * t; trailPos[trailHead * 3 + 2] = lz + (tail.z - lz) * t;
          trailAge[trailHead] = 1; trailHead = (trailHead + 1) % TRAIL;
        }
      }
    }
    (tg.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (tg.attributes.aAge as THREE.BufferAttribute).needsUpdate = true;
  }
  let trailHead = 0, lastHero = 0, lastDive = 0;
  function resetTrail() {
    trailAge.fill(0);
    const p = plane.root.position; for (let i = 0; i < TRAIL; i++) { trailPos[i * 3] = p.x; trailPos[i * 3 + 1] = p.y; trailPos[i * 3 + 2] = p.z; }
  }

  function buildMotes() {
    // scatter along the first half of the dive, around the camera's path
    mp.length = 0; mr.length = 0;
    const saved = { ...state };
    for (let i = 0; i < MOTES; i++) {
      state = { ...saved, intro: 1, hero: 1, dive: 0.08 + Math.random() * 0.5, route: 0, lift: 0 };
      solve();
      const c = camera.position.clone(), q = camera.quaternion.clone();
      const off = new THREE.Vector3((Math.random() * 2 - 1) * 40, (Math.random() * 2 - 1) * 26, -10 - Math.random() * 60).applyQuaternion(q);
      mp.push(c.x + off.x, c.y + off.y, c.z + off.z); mr.push(Math.random());
    }
    // and a second cloud for the lift into Highlights
    for (let i = 0; i < MOTES * 0.6; i++) {
      state = { ...saved, intro: 1, hero: 1, dive: 1, route: 4, lift: 0.15 + Math.random() * 0.5 };
      solve();
      const c = camera.position.clone(), q = camera.quaternion.clone();
      const off = new THREE.Vector3((Math.random() * 2 - 1) * 50, (Math.random() * 2 - 1) * 30, -15 - Math.random() * 80).applyQuaternion(q);
      mp.push(c.x + off.x, c.y + off.y, c.z + off.z); mr.push(Math.random());
    }
    state = saved;
    moteGeo.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3));
    moteGeo.setAttribute('aRnd', new THREE.Float32BufferAttribute(mr, 1));
    const n = mp.length / 3;
    streakPos = new Float32Array(n * 6);
    const at = new Float32Array(n * 2); for (let i = 0; i < n; i++) at[i * 2 + 1] = 1;
    streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
    streakGeo.setAttribute('aT', new THREE.BufferAttribute(at, 1));
  }

  function resize(info: ScreenInfo) {
    S = info;
    const dpr = Math.min(window.devicePixelRatio || 1, info.w < 760 ? 1.75 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(info.w, info.h, false);
    camera.aspect = info.w / info.h;
    camera.updateProjectionMatrix();
    f = info.h / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    buildIntro();
    buildMotes();
    solve();
    resetTrail();
  }

  let lastT = performance.now();
  function frame(now: number) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; time += dt;
    solve();
    // lights follow the camera so the plane is always lit like a night shot: cool key from above, warm city light from below
    key.position.copy(camPos).add(v3().set(-60, 90, 40).applyQuaternion(camQuat)); key.target.position.copy(look);
    warm.position.copy(camPos).add(v3().set(70, -60, 10).applyQuaternion(camQuat)); warm.target.position.copy(look);
    hemi.position.copy(look).add(plane.root.position.clone().normalize().multiplyScalar(10));
    rim.position.copy(look).add(v3().set(20, 40, -120).applyQuaternion(camQuat)); rim.target.position.copy(look);
    plane.update(time, planeScale);
    updateTrail(dt);
    trailMat.uniforms.uOpacity.value = trailOp;
    trailMat.uniforms.uPx.value = f * renderer.getPixelRatio();
    trailMat.uniforms.uSize.value = 0.07;
    moteMat.uniforms.uOpacity.value = moteOp;
    streakMat.uniforms.uOpacity.value = moteOp;
    if (moteOp > 0.001 && streakPos.length) {
      // stretch each mote back along the camera's movement this frame
      const vel = haveLast ? camPos.clone().sub(lastCam) : v3();
      const len = Math.min(14, vel.length() * 2.2);
      const back = vel.lengthSq() > 1e-8 ? vel.normalize().multiplyScalar(-len) : v3();
      for (let i = 0, n = mp.length / 3; i < n; i++) {
        const x = mp[i * 3], y = mp[i * 3 + 1], z = mp[i * 3 + 2];
        streakPos[i * 6] = x; streakPos[i * 6 + 1] = y; streakPos[i * 6 + 2] = z;
        streakPos[i * 6 + 3] = x + back.x; streakPos[i * 6 + 4] = y + back.y; streakPos[i * 6 + 5] = z + back.z;
      }
      (streakGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
    lastCam.copy(camPos); haveLast = true;
    moteMat.uniforms.uPx.value = f * renderer.getPixelRatio();
    globe.setPx(f * renderer.getPixelRatio());
    {
      const cd = camPos.clone().normalize();
      const left = v3().set(-1, 0, 0).applyQuaternion(camQuat), up = v3().set(0, 1, 0).applyQuaternion(camQuat);
      globe.sun.copy(cd.multiplyScalar(0.34).addScaledVector(left, 0.85).addScaledVector(up, 0.3)).normalize();
    }
    globe.setOpacity(globeOp);
    globe.setRoute(state.route + (state.dive >= 1 ? 0 : -1), time);
    // shift the Earth to the right where the words sit on the left
    // shift the Earth: to the right of the words on wide screens, up above them on phones
    const sx = S && S.textLeft ? -0.19 * S.w * viewShift : 0, sy = S && !S.textLeft ? 0.17 * S.h * viewShift : 0;
    if (S) { if (Math.abs(sx) + Math.abs(sy) > 0.5) camera.setViewOffset(S.w, S.h, sx, sy, S.w, S.h); else camera.clearViewOffset(); }
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(planeScene, camera);
  }

  return {
    resize,
    set(s: Partial<WorldState>) { state = { ...state, ...s }; },
    get: () => state,
    frame,
    heroDelta: () => heroDelta.clone(),
    focal: () => f,
    planeScreen() { // plane centre on the stage, in px
      const p = plane.root.position.clone().project(camera);
      return { x: (p.x + 1) / 2 * (S ? S.w : 1), y: (1 - p.y) / 2 * (S ? S.h : 1) };
    },
    // frames of the same 3D plane for the Highlights reel: row 0 nose right, row 1 nose left; columns pitch from -STEP*K to +STEP*K degrees
    snapshotSheet(w: number, h: number, K: number, STEP: number) {
      const cols = 2 * K + 1, dpr = 2;
      const sheet = document.createElement('canvas'); sheet.width = cols * w * dpr; sheet.height = 2 * h * dpr;
      const g2 = sheet.getContext('2d')!;
      const r2 = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      r2.setPixelRatio(dpr); r2.setSize(w, h); r2.toneMapping = THREE.ACESFilmicToneMapping; r2.outputColorSpace = THREE.SRGBColorSpace;
      const sc = new THREE.Scene(); sc.environment = planeScene.environment; sc.environmentIntensity = 0.3;
      sc.add(new THREE.HemisphereLight('#9db6ff', '#2a1440', 0.9));
      const k2 = new THREE.DirectionalLight('#dfe6ff', 2.3); k2.position.set(-2, 3, 3); sc.add(k2);
      const w2 = new THREE.DirectionalLight('#ffb070', 1.4); w2.position.set(2, -2, 2); sc.add(w2);
      const p2 = createPlane(); p2.setLights(0); p2.update(0.3, 1);
      sc.add(p2.root);
      const cam = new THREE.PerspectiveCamera(22, w / h, 0.1, 20); cam.position.set(-0.12, 0.33, 1.42); cam.lookAt(0, 0.0, 0);
      const Z = new THREE.Vector3(0, 0, 1);
      for (let row = 0; row < 2; row++) for (let c = 0; c < cols; c++) {
        const dir = row ? -1 : 1, pitch = (c - K) * STEP * Math.PI / 180;
        p2.root.rotation.set(0, dir * Math.PI / 2, 0);
        p2.root.rotateOnWorldAxis(Z, dir * pitch);
        // a touch of roll with pitch, as a real climb out of a turn would have
        p2.root.rotateOnWorldAxis(new THREE.Vector3(dir, 0, 0), -pitch * 0.35);
        r2.render(sc, cam);
        g2.drawImage(r2.domElement, c * w * dpr, row * h * dpr);
      }
      r2.dispose();
      return sheet.toDataURL('image/png');
    },
    snapshotSide(w: number, h: number) {
      // a clean side view of the plane for the Highlights row
      const r2 = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      r2.setPixelRatio(2); r2.setSize(w, h); r2.toneMapping = THREE.ACESFilmicToneMapping; r2.outputColorSpace = THREE.SRGBColorSpace;
      const sc = new THREE.Scene(); sc.environment = planeScene.environment; sc.environmentIntensity = 0.3;
      sc.add(new THREE.HemisphereLight('#9db6ff', '#2a1440', 0.9));
      const k2 = new THREE.DirectionalLight('#dfe6ff', 2.3); k2.position.set(-2, 3, 3); sc.add(k2);
      const w2 = new THREE.DirectionalLight('#ffb070', 1.4); w2.position.set(2, -2, 2); sc.add(w2);
      const p2 = createPlane(); p2.setLights(0); p2.update(0.3, 1);
      p2.root.rotation.y = Math.PI / 2; // nose to the right
      sc.add(p2.root);
      const cam = new THREE.PerspectiveCamera(22, w / h, 0.1, 20); cam.position.set(-0.12, 0.33, 1.42); cam.lookAt(0, 0.0, 0);
      r2.render(sc, cam);
      const url = r2.domElement.toDataURL('image/png');
      r2.dispose();
      return url;
    },
  };
}
export type World = Awaited<ReturnType<typeof createWorld>>;
