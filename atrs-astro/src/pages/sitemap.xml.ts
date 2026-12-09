import { getCollection } from 'astro:content';
export const prerender = true;

export async function GET() {
  const base = 'https://atrseng.co.ke';
  const today = new Date().toISOString().slice(0, 10);
  const fixed = ['/', '/services/', '/services/transport-planning-and-engineering/', '/services/awareness/', '/services/traffic-engineering/', '/services/traffic-impact-assessment/',
    '/services/mobility-planning/', '/services/low-emission-transport/',
    '/services/road-safety-engineering/', '/services/data-analytics/',
    '/projects/', '/insights/', '/about/', '/partner/', '/contact/',
    '/capability-statement/', '/tools/traffic-impact-assessment-calculator/', '/credentials/', '/privacy/', '/terms/'];
  const projects = (await getCollection('projects')).map((p) => ({ u: `/projects/${p.slug}/`, d: today }));
  const articles = (await getCollection('articles')).map((a) => ({ u: `/insights/${a.slug}/`, d: a.data.date.toISOString().slice(0, 10) }));
  const urls = [...fixed.map((u) => ({ u, d: today })), ...projects, ...articles]
    .map(({ u, d }) => `  <url><loc>${base}${u}</loc><lastmod>${d}</lastmod></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } });
}
