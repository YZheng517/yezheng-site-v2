// A small airliner, modelled in code. Nose points to +Z, up is +Y, left wing is +X.
// Length is 1 unit. Lit like a real aircraft at night: painted fuselage, nav lights, strobes.
import * as THREE from 'three';

const CREAM = '#EFE9DC', COBALT = '#1b2a8f', RED = '#E2553A', NAVY = '#0b0f33';

function fuselageTexture() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 512;
  const g = c.getContext('2d')!;
  // u runs round the body (0 → 1), v runs along it (0 tail → 1 nose)
  // The lathe maps u across the canvas width and v down its height, so paint in that frame.
  g.fillStyle = '#ece6d9'; g.fillRect(0, 0, c.width, c.height);
  // belly a touch darker, like a real painted aircraft
  const belly = g.createLinearGradient(0, 0, c.width, 0);
  belly.addColorStop(0.0, 'rgba(160,160,170,0.55)'); belly.addColorStop(0.18, 'rgba(160,160,170,0)');
  belly.addColorStop(0.82, 'rgba(160,160,170,0)'); belly.addColorStop(1.0, 'rgba(160,160,170,0.55)');
  g.fillStyle = belly; g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Paint stripes and windows on the fuselage in (u = around, v = along) coordinates. */
function paintFuselage(tex: HTMLCanvasElement) {
  const g = tex.getContext('2d')!;
  const W = tex.width, H = tex.height;
  // Lathe UVs: u = angle / 2π starting at +X? three's LatheGeometry starts at angle 0 → (sin 0, cos 0) = +Z of the lathe,
  // which after our rotateX ends up pointing down (-Y). So u = 0 is the belly, u = 0.25 one side, u = 0.5 the top.
  const band = (u0: number, u1: number, v0: number, v1: number, color: string) => {
    g.fillStyle = color; g.fillRect(u0 * W, (1 - v1) * H, (u1 - u0) * W, (v1 - v0) * H);
  };
  for (const side of [0.25, 0.75]) {
    // cobalt cheat line under the windows, thin red pinstripe
    band(side - 0.035, side - 0.012, 0.08, 0.86, COBALT);
    band(side - 0.044, side - 0.038, 0.12, 0.84, RED);
    // passenger windows
    g.fillStyle = '#16204f';
    for (let v = 0.16; v < 0.78; v += 0.0165) {
      if (Math.abs(v - 0.5) < 0.012 || Math.abs(v - 0.62) < 0.01) continue; // door gaps
      const x = (side + 0.006) * W, y = (1 - v) * H;
      g.beginPath(); g.ellipse(x, y, 4.2, 3.2, 0, 0, Math.PI * 2); g.fill();
    }
    // doors
    g.strokeStyle = 'rgba(40,40,60,0.55)'; g.lineWidth = 2;
    for (const v of [0.5, 0.82, 0.2]) g.strokeRect((side - 0.01) * W, (1 - v - 0.012) * H, 0.035 * W, 0.024 * H);
  }
  // cockpit windows, wrapping the nose
  g.fillStyle = '#0b1238';
  for (const side of [0.25, 0.75]) {
    for (let k = 0; k < 3; k++) {
      const u = side + (side < 0.5 ? 1 : -1) * (0.05 + k * 0.045);
      g.beginPath();
      const x = u * W, y = (1 - 0.915) * H;
      g.moveTo(x - 26, y + 7); g.lineTo(x + 26, y + 7); g.lineTo(x + 22, y - 7); g.lineTo(x - 22, y - 7); g.closePath(); g.fill();
    }
  }
}

export interface Plane {
  root: THREE.Group;
  body: THREE.Group;
  update(time: number, scale: number): void;
  setLights(on: number): void;
}

export function createPlane(): Plane {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const tex = fuselageTexture(); paintFuselage(tex);
  const map = new THREE.CanvasTexture(tex);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const paint = new THREE.MeshStandardMaterial({ map, roughness: 0.38, metalness: 0.25 });
  const wingMat = new THREE.MeshStandardMaterial({ color: '#d9d6cf', roughness: 0.45, metalness: 0.35 });
  const tailMat = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.4, metalness: 0.2 });
  const engineMat = new THREE.MeshStandardMaterial({ color: '#e9e4d8', roughness: 0.35, metalness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#141a3a', roughness: 0.6, metalness: 0.2 });
  const cobaltMat = new THREE.MeshStandardMaterial({ color: COBALT, roughness: 0.4, metalness: 0.2 });

  // ---- fuselage: a lathe along Y, turned so the nose faces +Z ----
  const R = 0.052, pts: THREE.Vector2[] = [];
  const N = 64;
  for (let i = 0; i <= N; i++) {
    const y = -0.5 + i / N;
    let r: number;
    if (y > 0.40) { const t = (y - 0.40) / 0.10; r = R * Math.sqrt(Math.max(0, 1 - t * t)) ; r = Math.max(r, 0.0005); r *= 1 - 0.08 * t; }
    else if (y > -0.22) r = R;
    else { const t = (-0.22 - y) / 0.28; r = R * (1 - 0.82 * Math.pow(t, 1.25)); }
    pts.push(new THREE.Vector2(Math.max(0.0008, r), y));
  }
  const fusGeo = new THREE.LatheGeometry(pts, 48);
  fusGeo.rotateX(Math.PI / 2);
  // upswept tail and a slightly drooped nose
  const pa = fusGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pa.count; i++) {
    const z = pa.getZ(i);
    let dy = 0;
    if (z < -0.22) dy += Math.pow((-0.22 - z) / 0.28, 1.6) * 0.045;
    if (z > 0.40) dy -= Math.pow((z - 0.40) / 0.10, 2) * 0.012;
    pa.setY(i, pa.getY(i) + dy);
  }
  fusGeo.computeVertexNormals();
  const fus = new THREE.Mesh(fusGeo, paint);
  body.add(fus);

  // ---- swept, tapered wing with dihedral ----
  function wing(span: number, rootLE: number, rootTE: number, tipLE: number, tipTE: number, thick: number, mat: THREE.Material) {
    const s = new THREE.Shape();
    s.moveTo(0, rootLE); s.lineTo(span, tipLE); s.lineTo(span, tipTE); s.lineTo(0, rootTE); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.45, bevelSize: thick * 0.35, bevelSegments: 3, steps: 1 });
    g.translate(0, 0, -thick / 2);
    // shape lies in XY (x = span, y = chordwise); turn chordwise onto Z
    g.rotateX(Math.PI / 2);
    // thin the wing towards the tip
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) * (1 - 0.55 * (x / span))); }
    g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
  for (const side of [1, -1]) {
    const w = wing(0.5, 0.11, -0.09, -0.17, -0.25, 0.016, wingMat);
    w.scale.set(side, 1, 1);
    w.position.set(side * 0.03, -0.028, 0.0);
    w.rotation.z = side * THREE.MathUtils.degToRad(5.5);
    body.add(w);
    // winglet
    const wl = wing(0.06, 0.0, -0.05, -0.04, -0.07, 0.006, tailMat);
    wl.rotation.z = Math.PI / 2;
    wl.position.set(side * 0.528, -0.028 + Math.sin(THREE.MathUtils.degToRad(5.5)) * 0.5 - 0.004, -0.17);
    body.add(wl);
    // horizontal stabiliser
    const hs = wing(0.19, -0.33, -0.43, -0.45, -0.50, 0.01, wingMat);
    hs.scale.set(side, 1, 1);
    hs.position.set(side * 0.012, 0.022, 0);
    hs.rotation.z = side * THREE.MathUtils.degToRad(7);
    body.add(hs);
    // engine nacelle under the wing
    const nac = new THREE.LatheGeometry([
      new THREE.Vector2(0.024, 0.0), new THREE.Vector2(0.031, 0.02), new THREE.Vector2(0.033, 0.07),
      new THREE.Vector2(0.03, 0.12), new THREE.Vector2(0.018, 0.155), new THREE.Vector2(0.01, 0.17),
    ].reverse().map((v) => new THREE.Vector2(v.x, 0.17 - v.y)), 32);
    nac.rotateX(Math.PI / 2);
    const eng = new THREE.Mesh(nac, engineMat);
    eng.position.set(side * 0.17, -0.07, 0.02);
    body.add(eng);
    const inlet = new THREE.Mesh(new THREE.CircleGeometry(0.022, 24), darkMat);
    inlet.position.set(side * 0.17, -0.07, 0.191);
    body.add(inlet);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0335, 0.0335, 0.012, 32, 1, true), cobaltMat);
    stripe.rotation.x = Math.PI / 2; stripe.position.set(side * 0.17, -0.07, 0.15);
    body.add(stripe);
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.04, 0.09), wingMat);
    pylon.position.set(side * 0.17, -0.045, 0.06);
    body.add(pylon);
  }
  // vertical fin, painted red
  {
    const s = new THREE.Shape();
    s.moveTo(-0.27, 0); s.lineTo(-0.45, 0.0); s.lineTo(-0.52, 0.21); s.lineTo(-0.455, 0.21); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2 });
    g.translate(0, 0, -0.004);
    g.rotateY(-Math.PI / 2); // shape x → -z? place the fin in the YZ plane
    const fin = new THREE.Mesh(g, tailMat);
    fin.position.set(0, 0.04, 0);
    body.add(fin);
  }

  // ---- lights: red left, green right, white strobes, red beacon ----
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!; const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const light = (color: string, pos: [number, number, number], size: number) => {
    const m = new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    const sp = new THREE.Sprite(m); sp.position.set(...pos); sp.scale.setScalar(size); sp.renderOrder = 5;
    body.add(sp); return sp;
  };
  const tipY = -0.028 + Math.sin(THREE.MathUtils.degToRad(5.5)) * 0.53;
  const navL = light('#ff3b2f', [0.535, tipY + 0.005, -0.2], 0.09);
  const navR = light('#34ff8a', [-0.535, tipY + 0.005, -0.2], 0.09);
  const strobes = [light('#ffffff', [0.54, tipY, -0.23], 0.16), light('#ffffff', [-0.54, tipY, -0.23], 0.16), light('#ffffff', [0, 0.06, -0.5], 0.12)];
  const beacon = light('#ff2a1a', [0, 0.056, 0.05], 0.08);
  const belly = light('#ff2a1a', [0, -0.056, -0.05], 0.07);

  let lightsOn = 1;
  return {
    root, body,
    setLights(on) { lightsOn = on; },
    update(time, scale) {
      // double-flash strobes every 1.2 s, beacon every 1 s
      const s = time % 1.2, flash = (s < 0.05 || (s > 0.12 && s < 0.17)) ? 1 : 0;
      strobes.forEach((sp) => { sp.material.opacity = flash * lightsOn; sp.scale.setScalar(0.22 * (flash ? 1 : 0.01)); });
      const b = (time % 1.0) < 0.1 ? 1 : 0.15;
      beacon.material.opacity = b * lightsOn; belly.material.opacity = (((time + 0.5) % 1.0) < 0.1 ? 1 : 0.15) * lightsOn;
      navL.material.opacity = navR.material.opacity = 0.95 * lightsOn;
      // keep the glow readable at small sizes
      const k = Math.min(3, Math.max(1, 0.9 / Math.max(0.15, scale)));
      [navL, navR].forEach((sp) => sp.scale.setScalar(0.08 * k));
      beacon.scale.setScalar(0.07 * k); belly.scale.setScalar(0.06 * k);
    },
  };
}
