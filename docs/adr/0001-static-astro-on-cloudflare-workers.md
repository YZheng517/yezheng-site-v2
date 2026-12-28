# Static Astro site on Cloudflare Workers

Every page is generated as static HTML by Astro at build time and served from Cloudflare Workers with static assets. All words live in the HTML, so search engines and AI crawlers read the site without running scripts, and the same Worker can later handle the few dynamic parts (Variants, forms) on the same domain.

## Considered Options

- **Next.js as the main site**: ships React on every page for content that rarely changes; kept for a later stand-alone tool on a subdomain.
- **Client-rendered single page**: crawlers would see an empty shell.
- **GitHub Pages**: no server-side code and no preview URLs.
