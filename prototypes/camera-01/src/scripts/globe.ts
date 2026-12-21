// Dot-matrix globe drawn on a canvas. Land is a grid of squares; squares light up
// red where the route has passed. The camera (center + zoom) is driven from outside.
import { geoOrthographic, geoInterpolate, geoDistance } from 'd3-geo';

type Dot = [number, number, number]; // lon, lat, t (route progress when lit, -1 never)
export interface GlobeData { dots: Dot[]; stops: [number, number][] }

const COBALT = '#2e3f9e', RED = '#c44a2c', INK = '#1c1d22', PAPER = '#e4dfd4', SEA = '#d3cdc0';

export function createGlobe(canvas: HTMLCanvasElement, data: GlobeData) {
  const ctx = canvas.getContext('2d')!;
  const proj = geoOrthographic().clipAngle(90);
  const legs = data.stops.slice(0, -1).map((s, i) => geoInterpolate(s, data.stops[i + 1]));
  const state = { zoom: 1, route: 0, follow: 1 };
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
    const R = Math.min(w, h) * 0.46 * state.zoom;
    proj.scale(R).translate([w / 2, h / 2]).rotate([-center[0], -center[1]]);

    // sea
    ctx.fillStyle = SEA;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, R, 0, Math.PI * 2); ctx.fill();

    // land squares, batched by colour
    const base = R * 0.032;
    const blue = new Path2D(), red = new Path2D();
    for (const [lon, lat, t] of data.dots) {
      const d = geoDistance([lon, lat], center);
      if (d > 1.54) continue;
      const p = proj([lon, lat]);
      if (!p) continue;
      const s = base * (0.35 + 0.65 * Math.cos(d));
      if (p[0] < -s || p[1] < -s || p[0] > w + s || p[1] > h + s) continue;
      (t >= 0 && t <= state.route ? red : blue).rect(p[0] - s / 2, p[1] - s / 2, s, s);
    }
    ctx.fillStyle = COBALT; ctx.fill(blue);
    ctx.fillStyle = RED; ctx.fill(red);

    // travelled route, dotted
    ctx.fillStyle = RED;
    const steps = Math.floor(state.route * 40);
    for (let k = 0; k <= steps; k += 2) {
      const ll = planeAt(k / 40);
      if (geoDistance(ll, center) > 1.5) continue;
      const p = proj(ll); if (!p) continue;
      ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.4, R * 0.004), 0, Math.PI * 2); ctx.fill();
    }

    // stops
    data.stops.forEach((ll, i) => {
      if (geoDistance(ll, center) > 1.5) return;
      const p = proj(ll); if (!p) return;
      const s = Math.max(9, R * 0.03);
      ctx.fillStyle = state.route >= i - 0.02 ? RED : PAPER;
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.fillRect(p[0] - s / 2, p[1] - s / 2, s, s); ctx.strokeRect(p[0] - s / 2, p[1] - s / 2, s, s);
    });

    // plane, pointing along its leg
    if (state.route > 0.001 && state.route < 3.995) {
      const p = proj(plane)!, q = proj(planeAt(Math.min(4, state.route + 0.01)))!;
      if (p && q) {
        const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
        const k = Math.max(0.9, Math.min(1.6, R / 300));
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(a); ctx.scale(k, k);
        ctx.fillStyle = INK;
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
  return { state, draw, resize };
}
