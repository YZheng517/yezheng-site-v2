// Dot-matrix globe on a canvas, screen-print night palette. Land is a grid of squares that
// light up warm orange where the route has passed. The camera (zoom, route) is driven from outside.
import { geoOrthographic, geoInterpolate, geoDistance } from 'd3-geo';

type Dot = [number, number, number]; // lon, lat, t (route progress when lit, -1 never)
export interface GlobeData { dots: Dot[]; stops: [number, number][] }

const SEA = '#16237a', HALO = 'rgba(240,167,111,0.10)', LAND = '#d9d2c3', LIT = '#F0A76F', RED = '#E2553A', CREAM = '#EFE9DC', INK = '#0b0f33';

export function createGlobe(canvas: HTMLCanvasElement, data: GlobeData) {
  const ctx = canvas.getContext('2d')!;
  const proj = geoOrthographic().clipAngle(90);
  const legs = data.stops.slice(0, -1).map((s, i) => geoInterpolate(s, data.stops[i + 1]));
  const state = { zoom: 1, route: 0, plane: 1 };
  const last = { x: 0, y: 0, a: 0, size: 32 };
  let w = 0, h = 0, dpr = 1;

  const planeAt = (t: number) => {
    const i = Math.min(Math.floor(t), legs.length - 1);
    return legs[i](Math.min(1, Math.max(0, t - i)));
  };

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    draw();
  }

  function draw() {
    if (!w) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const plane = planeAt(state.route);
    const center: [number, number] = [plane[0], plane[1] * 0.6];
    const R = Math.min(w, h) * 0.44 * state.zoom;
    const cy = h * 0.5, cx = w > h * 1.2 ? w * 0.66 : w / 2;
    proj.scale(R).translate([cx, cy]).rotate([-center[0], -center[1]]);

    ctx.fillStyle = HALO;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = SEA;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

    const base = R * 0.03;
    const land = new Path2D(), lit = new Path2D();
    for (const [lon, lat, t] of data.dots) {
      const d = geoDistance([lon, lat], center);
      if (d > 1.54) continue;
      const p = proj([lon, lat]);
      if (!p) continue;
      const s = base * (0.35 + 0.65 * Math.cos(d));
      if (p[0] < -s || p[1] < -s || p[0] > w + s || p[1] > h + s) continue;
      (t >= 0 && t <= state.route ? lit : land).rect(p[0] - s / 2, p[1] - s / 2, s, s);
    }
    ctx.globalAlpha = 0.82; ctx.fillStyle = LAND; ctx.fill(land);
    ctx.globalAlpha = 1; ctx.fillStyle = LIT; ctx.fill(lit);

    // travelled route: vermilion dots
    ctx.fillStyle = RED;
    const steps = Math.floor(state.route * 40);
    for (let k = 0; k <= steps; k += 2) {
      const ll = planeAt(k / 40);
      if (geoDistance(ll, center) > 1.5) continue;
      const p = proj(ll); if (!p) continue;
      ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.6, R * 0.005), 0, Math.PI * 2); ctx.fill();
    }

    data.stops.forEach((ll, i) => {
      if (geoDistance(ll, center) > 1.5) return;
      const p = proj(ll); if (!p) return;
      const s = Math.max(10, R * 0.032);
      ctx.fillStyle = state.route >= i - 0.02 ? RED : CREAM;
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.fillRect(p[0] - s / 2, p[1] - s / 2, s, s); ctx.strokeRect(p[0] - s / 2, p[1] - s / 2, s, s);
    });

    // the plane from the hero, now seen from above
    {
      const p = proj(plane)!, q = state.route < 3.99 ? proj(planeAt(Math.min(4, state.route + 0.01)))! : null, o = proj(planeAt(Math.max(0, state.route - 0.01)))!;
      const k = Math.max(1, Math.min(1.8, R / 280));
      const a = p && q ? Math.atan2(q[1] - p[1], q[0] - p[0]) : p && o ? Math.atan2(p[1] - o[1], p[0] - o[0]) : 0;
      if (p) { last.x = p[0]; last.y = p[1]; last.a = a * 180 / Math.PI; last.size = 32 * k; }
      if (p && state.plane > 0.5) {
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(a); ctx.scale(k, k);
        ctx.fillStyle = CREAM; ctx.shadowColor = 'rgba(240,167,111,.5)'; ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(-14, -2); ctx.lineTo(13, -1.6); ctx.lineTo(16, 0); ctx.lineTo(13, 1.6); ctx.lineTo(-14, 2); ctx.closePath();
        ctx.moveTo(1, -1); ctx.lineTo(-6, -11); ctx.lineTo(-2, -11); ctx.lineTo(6, -1); ctx.closePath();
        ctx.moveTo(1, 1); ctx.lineTo(-6, 11); ctx.lineTo(-2, 11); ctx.lineTo(6, 1); ctx.closePath();
        ctx.moveTo(-11, -1); ctx.lineTo(-15, -6); ctx.lineTo(-12.5, -6); ctx.lineTo(-8, -1); ctx.closePath();
        ctx.fill(); ctx.restore();
      }
    }
  }

  new ResizeObserver(resize).observe(canvas);
  return { state, draw, resize, plane: last };
}
