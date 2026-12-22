// Build-time globe data: land points as a dot matrix, the route, and when each dot lights up.
import { geoContains, geoInterpolate, geoDistance } from 'd3-geo';
import { feature } from 'topojson-client';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const topo = JSON.parse(readFileSync(require.resolve('world-atlas/land-110m.json'), 'utf8'));
const land = feature(topo, topo.objects.land);

export const stops = [
  { id: 'changzhou', name: 'Changzhou', note: 'BS, Information Management & Information Systems · 2014–2018', ll: [119.97, 31.81] },
  { id: 'carbondale', name: 'Carbondale, Illinois', note: 'Exchange semester at SIU', ll: [-89.22, 37.73] },
  { id: 'newyork', name: 'New York', note: 'MS, Marketing Intelligence · Fordham University · 2018–2019', ll: [-74.0, 40.71] },
  { id: 'shanghai', name: 'Shanghai', note: 'Brand campaigns and launches · Weichao, Sina Weibo · 2020–2021', ll: [121.47, 31.23] },
  { id: 'toronto', name: 'Toronto', note: 'MBA, Niagara University in Ontario · now building AI for go-to-market teams', ll: [-79.38, 43.65] },
];

const STEP = 2.2; // degrees between dots
const rad = Math.PI / 180;
const samples = [];
for (let i = 0; i < stops.length - 1; i++) {
  const f = geoInterpolate(stops[i].ll, stops[i + 1].ll);
  for (let k = 0; k <= 60; k++) samples.push({ p: f(k / 60), t: i + k / 60 });
}
const dots = [];
for (let lat = -58; lat <= 80; lat += STEP) {
  const dlon = STEP / Math.cos(lat * rad);
  for (let lon = -180; lon < 180; lon += dlon) {
    const ll = [+lon.toFixed(2), +lat.toFixed(2)];
    if (!geoContains(land, ll)) continue;
    let t = -1;
    for (const s of samples) {
      if (geoDistance(ll, s.p) < 2.2 * rad) { t = +s.t.toFixed(3); break; }
    }
    dots.push([ll[0], ll[1], t]);
  }
}
export const globeData = { dots, stops: stops.map((s) => s.ll) };
