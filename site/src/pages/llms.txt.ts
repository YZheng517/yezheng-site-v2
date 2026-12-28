import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { site } from '../config/site';

/** A plain summary for AI readers (llmstxt.org): who this is and where the published pages are. */
export const GET: APIRoute = async () => {
  const projects = (await getCollection('projects')).sort((a, b) => (a.data.highlight?.order ?? 99) - (b.data.highlight?.order ?? 99));
  const lines = [
    `# ${site.name}`,
    '',
    `> ${site.description}`,
    '',
    `${site.person.name} is based in ${site.person.city}, Ontario, Canada.`,
    '',
    '## Work',
    '',
    ...projects.map((p) =>
      p.data.caseStudy === 'published'
        ? `- [${p.data.title}](${new URL(`/work/${p.id}/`, site.url).href}): ${p.data.description}`
        : `- ${p.data.title}: ${p.data.description}`,
    ),
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
