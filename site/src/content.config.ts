import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

const lonLat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);

/** A place on the Route where something was learned or done (see GLOSSARY.md). */
const stops = defineCollection({
  loader: file('src/content/stops/stops.json'),
  schema: z.object({
    order: z.number().int(),
    place: z.string(),
    lonLat,
    /** Places passed through without stopping; they belong to this Stop. */
    waypoints: z.array(z.object({ place: z.string(), lonLat })).default([]),
    /** The small line above the Skill Word, e.g. "Changzhou → Carbondale". */
    label: z.string(),
    skillWord: z.string(),
    proof: z.string(),
    tags: z.array(z.string()).min(1),
  }),
});

const loops = ['review', 'ads', 'hackathon'] as const;

/** A piece of work with a result Ye can state. Its Markdown body is the Case Study. */
const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: 'src/content/projects' }),
  schema: z.object({
    title: z.string(),
    description: z.string().max(170),
    year: z.number().int(),
    /** draft = page exists with noindex and stays out of the sitemap; none = no Case Study page yet. */
    caseStudy: z.enum(['published', 'draft', 'none']),
    facts: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
    result: z.object({ from: z.string(), to: z.string(), unit: z.string() }).optional(),
    numbers: z.array(z.object({ value: z.string(), label: z.string() })).default([]),
    /** Present when the Project is a Highlight in the Reel. */
    highlight: z
      .object({
        order: z.number().int(),
        kicker: z.string(),
        title: z.string(),
        short: z.string(),
        detail: z.string(),
        tags: z.array(z.string()),
        loop: z.enum(loops),
      })
      .optional(),
  }),
});

/** Home page words, one entry per Locale (id = "en", later "zh"). */
const home = defineCollection({
  loader: file('src/content/home/home.json'),
  schema: z.object({ hi: z.string(), name: z.string(), role: z.string(), sub: z.string(), formula: z.string() }),
});

export const collections = { stops, projects, home };
