// A particle Earth: dense land dots lit by a low sun, city lights on the night side,
// an atmosphere rim, a star field, and the route as dotted arcs that lift off the surface.
import * as THREE from 'three';

export const R = 100;
const rad = Math.PI / 180;

export function llToVec(lon: number, lat: number, r = R, out = new THREE.Vector3()) {
  const phi = lat * rad, th = lon * rad;
  // +Y north, lon 0 towards +Z, lon 90E towards +X
  return out.set(r * Math.cos(phi) * Math.sin(th), r * Math.sin(phi), r * Math.cos(phi) * Math.cos(th));
}

function slerpDir(a: THREE.Vector3, b: THREE.Vector3, t: number, out: THREE.Vector3) {
  const om = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1));
  if (om < 1e-5) return out.copy(a);
  const s = Math.sin(om);
  return out.copy(a).multiplyScalar(Math.sin((1 - t) * om) / s).addScaledVector(b, Math.sin(t * om) / s);
}

const dotVert = /* glsl */`
  attribute float aRnd;
  attribute float aKind; // 0 land, 1 city, 2 ocean grid
  uniform float uPx;      // pixels per world unit at distance 1
  uniform float uSize;
  uniform vec3 uSun;
  uniform float uReveal;
  varying float vLight;
  varying float vKind;
  varying float vRnd;
  varying float vFacing;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(position);
    vLight = dot(n, uSun);
    vKind = aKind; vRnd = aRnd;
    // fade dots on the limb so the edge reads as a sphere
    vec3 vn = normalize(normalMatrix * n);
    vFacing = clamp(dot(vn, normalize(-mv.xyz)), 0.0, 1.0);
    float s = uSize * (aKind == 1.0 ? 1.6 + aRnd * 2.2 : (aKind == 2.0 ? 0.55 : 0.82 + aRnd * 0.36));
    // reveal: dots grow in from nothing, in a sweep by latitude band
    float rv = smoothstep(aRnd * 0.6, aRnd * 0.6 + 0.4, uReveal);
    gl_PointSize = max(1.0, s * uPx / -mv.z) * rv;
    gl_Position = projectionMatrix * mv;
  }`;
const dotFrag = /* glsl */`
  uniform float uOpacity;
  varying float vLight; varying float vKind; varying float vRnd; varying float vFacing;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float a;
    vec3 col;
    float day = smoothstep(-0.12, 0.35, vLight);
    if (vKind == 1.0) {
      // city lights: soft round glow, only on the night side
      float d = length(p) * 2.0;
      a = smoothstep(1.0, 0.0, d); a *= a;
      a *= (1.0 - day) * 0.95;
      col = mix(vec3(1.0, 0.62, 0.32), vec3(1.0, 0.86, 0.6), smoothstep(0.0, 0.4, 1.0 - d));
    } else {
      // square dots with a hair of rounding, like the dot matrix elsewhere on the site
      float d = length(p) * 2.0;
      a = 1.0 - smoothstep(0.62, 1.0, d);
      if (vKind == 2.0) { col = vec3(0.45, 0.58, 1.0); a *= 0.14 * (0.4 + 0.6 * day); }
      else {
        vec3 dayC = mix(vec3(0.92, 0.89, 0.82), vec3(1.0, 0.93, 0.8), vRnd);
        vec3 nightC = vec3(0.22, 0.27, 0.55);
        col = mix(nightC, dayC, day);
        // a warm band along the terminator, like dusk light on the ground
        col = mix(col, vec3(0.94, 0.62, 0.38), smoothstep(0.25, 0.0, abs(vLight - 0.02)) * 0.55);
        a *= 0.55 + 0.45 * day;
      }
    }
    a *= smoothstep(0.0, 0.25, vFacing) * uOpacity;
    if (a < 0.01) discard;
    gl_FragColor = vec4(col, a);
  }`;

export interface Globe {
  group: THREE.Group;
  stopsV: THREE.Vector3[];
  setOpacity(o: number): void;
  setRoute(r: number, time: number): void;
  setPx(px: number): void;
  routePoint(r: number, out: THREE.Vector3): THREE.Vector3;
  routeAlt(r: number): number;
  dirAt(r: number, out: THREE.Vector3): THREE.Vector3;
  sun: THREE.Vector3;
}

export async function createGlobe(landUrl: string, cities: [number, number, number][], stops: [number, number][]): Promise<Globe> {
  const group = new THREE.Group();
  const sun = new THREE.Vector3(-0.55, 0.45, 0.7).normalize();

  // ---- land mask from a small equirectangular image ----
  const img = new Image(); img.src = landUrl; await img.decode();
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext('2d', { willReadFrequently: true })!; cx.drawImage(img, 0, 0);
  const px = cx.getImageData(0, 0, cv.width, cv.height).data;
  const isLand = (lon: number, lat: number) => {
    const x = Math.min(cv.width - 1, Math.floor((lon + 180) / 360 * cv.width));
    const y = Math.min(cv.height - 1, Math.floor((90 - lat) / 180 * cv.height));
    return px[(y * cv.width + x) * 4] > 127;
  };

  // ---- Fibonacci sphere: evenly spaced dots, kept where there is land ----
  const N = 210000, pos: number[] = [], rnd: number[] = [], kind: number[] = [];
  const ga = Math.PI * (3 - Math.sqrt(5));
  const v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    // a Fibonacci lattice, jittered a little so no spiral pattern shows at grazing angles
    const y = THREE.MathUtils.clamp(1 - (i + 0.5 + (Math.random() - 0.5) * 0.5) / N * 2, -1, 1), r = Math.sqrt(1 - y * y), th = ga * i;
    const x = Math.cos(th) * r, z = Math.sin(th) * r;
    const lat = Math.asin(y) / rad, lon = Math.atan2(x, z) / rad;
    if (lat < -62) continue; // leave Antarctica out: the page is about a route across the north
    if (isLand(lon, lat)) {
      llToVec(lon, lat, R * 1.002, v); pos.push(v.x, v.y, v.z); rnd.push(Math.random()); kind.push(0);
    } else if (i % 9 === 0) {
      llToVec(lon, lat, R * 1.001, v); pos.push(v.x, v.y, v.z); rnd.push(Math.random()); kind.push(2);
    }
  }
  for (const [lon, lat, lp] of cities) {
    llToVec(lon, lat, R * 1.004, v); pos.push(v.x, v.y, v.z); rnd.push(THREE.MathUtils.clamp((lp - 5.4) / 2.0, 0, 1)); kind.push(1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRnd', new THREE.Float32BufferAttribute(rnd, 1));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  const dotMat = new THREE.ShaderMaterial({
    vertexShader: dotVert, fragmentShader: dotFrag, transparent: true, depthWrite: false,
    uniforms: { uPx: { value: 800 }, uSize: { value: 0.5 }, uSun: { value: sun }, uOpacity: { value: 1 }, uReveal: { value: 1 } },
  });
  const dots = new THREE.Points(g, dotMat);
  dots.renderOrder = 2;

  // ---- ocean sphere: deep cobalt, lit, with a brighter limb ----
  const seaMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uSun: { value: sun }, uOpacity: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vV;
      void main(){ vN = normalize(normalMatrix*normal); vW = normalize(position); vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uSun; uniform float uOpacity; varying vec3 vN; varying vec3 vW; varying vec3 vV;
      void main(){
        float l = dot(vW, uSun);
        vec3 night = vec3(0.035, 0.06, 0.24), day = vec3(0.07, 0.17, 0.55);
        vec3 c = mix(night, day, smoothstep(-0.2, 0.6, l));
        float rim = pow(1.0 - max(dot(vN, vV), 0.0), 3.0);
        c += vec3(0.25, 0.42, 1.0) * rim * 0.55;
        // sun glint
        c += vec3(0.5, 0.55, 0.8) * pow(max(dot(reflect(-uSun, vW), vV), 0.0), 40.0) * 0.12;
        // screen-print halftone: a fine dot screen whose dots grow with the light
        vec2 g = gl_FragCoord.xy / 3.2; vec2 cell = fract(g) - 0.5;
        float lum = smoothstep(-0.3, 0.8, l);
        float dotR = 0.18 + 0.28 * lum;
        float ht = 1.0 - smoothstep(dotR - 0.08, dotR + 0.08, length(cell));
        c = mix(c * 0.86, c * 1.12, ht);
        gl_FragColor = vec4(c, uOpacity);
      }`,
  });
  const sea = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 96), seaMat);
  sea.renderOrder = 1;

  // ---- atmosphere: a glow on the back side of a slightly bigger sphere ----
  const atmoMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    uniforms: { uOpacity: { value: 1 }, uSun: { value: sun } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ vN = normalize(normalMatrix*normal); vW = normalize(position); vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uOpacity; uniform vec3 uSun; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){ float f = pow(clamp(1.0 - abs(dot(vN, vV)) , 0.0, 1.0), 0.0) ; float i = pow(max(0.0, dot(-vN, vV)) , 6.0);
        float lit = 0.45 + 0.55 * smoothstep(-0.4, 0.5, dot(vW, uSun));
        gl_FragColor = vec4(vec3(0.36, 0.52, 1.0) * i * 1.25 * lit, i * uOpacity); }`,
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.13, 96, 64), atmoMat);

  // ---- stars ----
  const sp: number[] = [], ss: number[] = [];
  for (let i = 0; i < 2600; i++) {
    v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize().multiplyScalar(1600 + Math.random() * 800);
    sp.push(v.x, v.y, v.z); ss.push(Math.random());
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  sg.setAttribute('aRnd', new THREE.Float32BufferAttribute(ss, 1));
  const starMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uOpacity: { value: 1 }, uTime: { value: 0 } },
    vertexShader: `attribute float aRnd; varying float vR; uniform float uTime; varying float vTw; void main(){ vR=aRnd; vTw = 0.6+0.4*sin(uTime*(1.0+aRnd*3.0)+aRnd*40.0); vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = 1.0 + aRnd*aRnd*2.2; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uOpacity; varying float vR; varying float vTw; void main(){ vec2 p = gl_PointCoord-0.5; float a = smoothstep(0.5,0.0,length(p)); gl_FragColor = vec4(vec3(0.93,0.91,0.86), a*uOpacity*(0.25+0.6*vR)*vTw); }`,
  });
  const stars = new THREE.Points(sg, starMat);

  // ---- route: dotted arcs that lift off the ground, revealed as the plane flies ----
  const stopsV = stops.map(([lo, la]) => llToVec(lo, la, 1));
  const legs = stopsV.slice(0, -1).map((a, i) => ({ a, b: stopsV[i + 1], ang: Math.acos(THREE.MathUtils.clamp(a.dot(stopsV[i + 1]), -1, 1)) }));
  const routeAlt = (r: number) => {
    const i = Math.min(legs.length - 1, Math.max(0, Math.floor(r))), t = THREE.MathUtils.clamp(r - i, 0, 1);
    return R * (0.012 + Math.sin(Math.PI * t) * (0.03 - 0.008 * legs[i].ang / Math.PI));
  };
  const dirAt = (r: number, out: THREE.Vector3) => {
    const i = Math.min(legs.length - 1, Math.max(0, Math.floor(r))), t = THREE.MathUtils.clamp(r - i, 0, 1);
    // ease in and out of each stop, like a real flight: slower around take-off and landing
    const e = t * t * (3 - 2 * t) * 0.35 + t * 0.65;
    return slerpDir(legs[i].a, legs[i].b, e, out);
  };
  const _sideV = new THREE.Vector3();
  const routePoint = (r: number, out: THREE.Vector3) => {
    dirAt(r, out);
    const i = Math.min(legs.length - 1, Math.max(0, Math.floor(r))), t = THREE.MathUtils.clamp(r - i, 0, 1);
    // the legs out to Shanghai and back to Toronto share a path over the pole: pull them apart a little
    if (legs[i].ang > 1.6) {
      _sideV.crossVectors(legs[i].a, legs[i].b).normalize();
      out.addScaledVector(_sideV, Math.sin(Math.PI * t) * 0.07 * (i % 2 ? 1 : -1)).normalize();
    }
    return out.multiplyScalar(R + routeAlt(r));
  };
  const RP: number[] = [], RT: number[] = [];
  const per = 110;
  for (let i = 0; i < legs.length; i++) for (let k = 0; k <= per; k++) {
    const r = i + k / per; routePoint(r, v); RP.push(v.x, v.y, v.z); RT.push(r);
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(RP, 3));
  rg.setAttribute('aT', new THREE.Float32BufferAttribute(RT, 1));
  const routeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uR: { value: 0 }, uOpacity: { value: 1 }, uPx: { value: 800 } },
    vertexShader: `attribute float aT; uniform float uR; uniform float uPx; varying float vOn; varying float vAhead;
      void main(){ vOn = step(aT, uR); vAhead = smoothstep(uR+0.6, uR, aT) * (1.0 - vOn); vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = max(2.0, 1.25*uPx/-mv.z); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uOpacity; varying float vOn; varying float vAhead;
      void main(){ vec2 p = gl_PointCoord-0.5; float a = smoothstep(0.5,0.35,length(p));
        vec3 c = mix(vec3(0.94,0.91,0.86), vec3(0.89,0.33,0.23), vOn);
        a *= (vOn*0.95 + vAhead*0.22) * uOpacity; if (a<0.01) discard; gl_FragColor = vec4(c, a); }`,
  });
  const route = new THREE.Points(rg, routeMat);
  route.renderOrder = 3;

  // ---- stops: a square marker and a ring that pulses when the plane arrives ----
  const markers = stopsV.map((d, i) => {
    const m = new THREE.Group();
    const sq = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), new THREE.MeshBasicMaterial({ color: '#EFE9DC', transparent: true, depthWrite: false }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.0, 3.6, 64), new THREE.MeshBasicMaterial({ color: '#E2553A', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.add(sq, ring);
    m.position.copy(d).multiplyScalar(R * 1.006);
    m.lookAt(d.clone().multiplyScalar(R * 2));
    m.renderOrder = 4;
    group.add(m);
    return { m, sq, ring, i };
  });

  group.add(stars, sea, dots, atmo, route);

  let op = 1;
  return {
    group, stopsV, sun,
    setOpacity(o) {
      op = o;
      dotMat.uniforms.uOpacity.value = o; seaMat.uniforms.uOpacity.value = o; atmoMat.uniforms.uOpacity.value = o;
      starMat.uniforms.uOpacity.value = o; routeMat.uniforms.uOpacity.value = o * o * o;
      markers.forEach(({ sq, ring }) => { (sq.material as THREE.MeshBasicMaterial).opacity = o; (ring.material as THREE.MeshBasicMaterial).opacity = o; });
      group.visible = o > 0.001;
      dotMat.uniforms.uReveal.value = THREE.MathUtils.clamp(o * 1.4, 0, 1);
    },
    setPx(p) { dotMat.uniforms.uPx.value = p; routeMat.uniforms.uPx.value = p; },
    setRoute(r, time) {
      routeMat.uniforms.uR.value = r;
      starMat.uniforms.uTime.value = time;
      markers.forEach(({ sq, ring, i }) => {
        const reached = r >= i - 0.02;
        (sq.material as THREE.MeshBasicMaterial).color.set(reached ? '#E2553A' : '#EFE9DC');
        const since = r - i; // 0 at arrival
        const pulse = since >= -0.02 && since < 0.6 ? (since + 0.02) / 0.62 : -1;
        ring.visible = pulse >= 0;
        if (pulse >= 0) { ring.scale.setScalar(0.6 + pulse * 2.2); (ring.material as THREE.MeshBasicMaterial).opacity = op * (1 - pulse); }
      });
    },
    routePoint, routeAlt, dirAt,
  };
}
