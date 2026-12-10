import { getCollection } from 'astro:content';

// Live project-evidence feed for the AI Drafting Agent.
//
// Regenerated from the portfolio (src/content/projects) on every site build,
// so any project added or edited on the website is automatically citable by
// the agent on its next run: no manual evidence script, no Studio redeploy.
// The Studio tool fetches this URL (CORS-open via public/_headers) and falls
// back to a bundled snapshot only if the fetch fails.
export async function GET() {
  const projects = await getCollection('projects');
  const evidence = projects
    .map((p) => ({
      slug: p.slug,
      url: `/projects/${p.slug}/`,
      title: p.data.heading || p.data.title,
      shortTitle: p.data.title,
      client: p.data.client || null,
      leadConsultant: p.data.leadConsultant || null,
      role: p.data.role || null,
      period: p.data.period || null,
      location: p.data.location || null,
      country: p.data.country || null,
      keyPersonnel: Boolean(p.data.keyPersonnel),
      featured: Boolean(p.data.featured),
      order: typeof p.data.order === 'number' ? p.data.order : 99,
      filters: p.data.filters || [],
      tags: p.data.tags || [],
      summary: (p.data.summary || '').trim(),
      scope: (p.data.scope || []).map((s) => ({ title: s.title || '', outcome: (s.outcome || '').trim() })),
    }))
    .sort((a, b) => a.order - b.order);

  return new Response(
    JSON.stringify({ generatedAt: new Date().toISOString(), count: evidence.length, projects: evidence }, null, 2),
    {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      },
    }
  );
}
