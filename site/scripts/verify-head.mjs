// Checks every built page against the <head> list in D-033. Exits non-zero on any miss.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const pages = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name.endsWith('.html')) pages.push(p);
  }
})(dist);

const sitemap = readFileSync(join(dist, 'sitemap-0.xml'), 'utf8');
const problems = [];
const titles = new Map();

for (const file of pages) {
  const html = readFileSync(file, 'utf8');
  const page = '/' + relative(dist, file).replace(/index\.html$/, '');
  const has = (re) => re.test(html);
  const need = (re, what) => { if (!has(re)) problems.push(`${page}: missing ${what}`); };
  const meta = (attr, key) => html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1];

  need(/<html lang="(en|zh-CN)"/, 'html lang');
  need(/<meta charset="utf-8"/, 'charset');
  need(/<meta name="viewport"/, 'viewport');
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  if (!title) problems.push(`${page}: missing title`);
  else if (titles.has(title)) problems.push(`${page}: title repeats ${titles.get(title)}`);
  else titles.set(title, page);
  const desc = meta('name', 'description');
  if (!desc) problems.push(`${page}: missing description`);
  else if (desc.length > 170) problems.push(`${page}: description is ${desc.length} characters`);
  need(/<link rel="canonical" href="https:\/\//, 'absolute canonical');
  for (const k of ['og:type', 'og:title', 'og:description', 'og:url', 'og:image', 'og:locale']) if (!meta('property', k)) problems.push(`${page}: missing ${k}`);
  need(/<meta name="theme-color"/, 'theme-color');
  need(/<link rel="icon"/, 'favicon');

  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  if (!ld) problems.push(`${page}: missing JSON-LD`);
  else {
    try {
      const graph = JSON.parse(ld)['@graph'] ?? [];
      const person = graph.find((n) => n['@type'] === 'Person');
      if (!person?.address?.addressLocality) problems.push(`${page}: JSON-LD Person has no locality`);
      if (!graph.some((n) => n['@type'] === 'WebSite')) problems.push(`${page}: JSON-LD has no WebSite`);
    } catch { problems.push(`${page}: JSON-LD does not parse`); }
  }

  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? '';
  const noindex = has(/<meta name="robots" content="noindex"/);
  const listed = sitemap.includes(`<loc>${canonical}</loc>`);
  if (noindex && listed) problems.push(`${page}: noindex but listed in the sitemap`);
  if (!noindex && !listed && !page.startsWith('/404')) problems.push(`${page}: indexable but not in the sitemap`);
  if (meta('property', 'og:type') === 'article' && !/"BreadcrumbList"/.test(ld ?? '')) problems.push(`${page}: article without breadcrumbs`);
}

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`head check: ${pages.length} pages OK`);
