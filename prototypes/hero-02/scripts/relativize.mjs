// Rewrite absolute /assets/ paths to relative ones, so the build works
// when served from a sub-path (e.g. a preview host). Not needed on Cloudflare.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
const root = 'dist';
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
for (const f of walk(root)) {
  if (!/\.(html|css)$/.test(f)) continue;
  const up = relative(dirname(f), root) || '.';
  const prefix = f.endsWith('.css') ? './' : `${up}/assets/`;
  const s = readFileSync(f, 'utf8').replaceAll('/assets/', prefix);
  writeFileSync(f, s);
}
