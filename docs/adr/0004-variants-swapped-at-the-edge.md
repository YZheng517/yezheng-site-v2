# Variants are swapped by the Worker, never in the browser

When the site shows a different Variant to a returning visitor or to a Visitor Kind, the Cloudflare Worker reads a first-party cookie and rewrites a few marked places in the HTML before it is sent. Swapping in the browser would flash the default first, shift the layout and could show crawlers inconsistent content. Requests without the cookie, including every crawler, always get the default page, and facts and numbers never change between Variants.
