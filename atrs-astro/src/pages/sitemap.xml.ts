import { getCollection } from 'astro:content';
export const prerender = true;

export async function GET() {
  const base = 'https://atrseng.co.ke';
  const fixed = ['/', '/services/', '/services/traffic-engineering/', '/services/road-safety-engineering/',
    '/services/awareness/', '/services/mobility-planning/', '/services/low-emission-transport/',
    '/services/data-analytics/', '/projects/', '/insights/', '/about/', '/partner/', '/contact/',
    '/credentials/', '/privacy/', '/terms/'];
  const projects = (await getCollection('projects')).map((p) => `/projects/${p.slug}/`);
  const articles = (await getCollection('articles')).map((a) => `/insights/${a.slug}/`);
  const urls = [...fixed, ...projects, ...articles]
    .map((u) => `  <url><loc>${base}${u}</loc></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } });
}
