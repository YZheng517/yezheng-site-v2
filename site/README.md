# yezhengmarketing.com · site

The production site. Astro (static) on Cloudflare Workers; see `docs/adr/` for why, and `GLOSSARY.md` at the repo root for the words used in the code.

```sh
npm install
npm run dev       # local preview at http://localhost:4321
npm run verify    # type check + build + <head> check on every page
```

## Where things live

| Path | What |
| --- | --- |
| `src/config/site.ts` | Facts about the site and its owner, used by every page's `<head>` |
| `src/content/` | Words and data: home copy, Route Stops, Projects (each Markdown body is the Case Study) |
| `src/components/layout/Head.astro` | Title, description, canonical, hreflang, Open Graph, JSON-LD |
| `src/components/home/` | The One-Take and the Reel |
| `src/components/loops/` | One Stack Loop per Highlight |
| `src/scripts/one-take/` | Camera, globe, plane and Reel motion (three.js + GSAP) |
| `src/pages/` | Routes: `/`, `/work/<project>/`, `robots.txt`, `llms.txt`, 404 |
| `scripts/verify-head.mjs` | Fails the build when a page misses part of the `<head>` checklist |

## Adding a Project

Add `src/content/projects/<slug>.md`. Set `caseStudy: none` until the page is written, `draft` while it is reviewed (noindex, kept out of the sitemap; also list it in `site.unlisted`), `published` when it is live. Add a `highlight` block to put it in the Reel; a new Stack Loop goes in `src/components/loops/`.

Frame-by-frame test hooks are exposed only with `?debug` in the address.
