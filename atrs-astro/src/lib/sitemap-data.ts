import { getCollection } from 'astro:content';
import { sanityClient } from '../sanity/client';

export type SitemapUrl = {
  path: string;
  lastmod?: string;
};

const base = 'https://atrseng.co.ke';

function entry(path: string, lastmod?: string): SitemapUrl {
  return { path, ...(lastmod ? { lastmod } : {}) };
}

function xmlEscape(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function renderSitemap(urls: SitemapUrl[]) {
  const items = urls
    .map(({ path, lastmod }) => {
      const modified = lastmod ? `\n    <lastmod>${xmlEscape(lastmod)}</lastmod>` : '';
      return `  <url>\n    <loc>${xmlEscape(base + path)}</loc>${modified}\n  </url>`;
    })
    .join('\n');

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
}

export function renderSitemapIndex() {
  const children = ['pages', 'services', 'projects', 'insights'];
  const items = children
    .map((name) => `  <sitemap>\n    <loc>${base}/sitemap-${name}.xml</loc>\n  </sitemap>`)
    .join('\n');

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</sitemapindex>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
}

export function getPageUrls(): SitemapUrl[] {
  return [
    entry('/'),
    entry('/about/'),
    entry('/partner/'),
    entry('/contact/'),
    entry('/capability-statement/'),
    entry('/tools/traffic-impact-assessment-calculator/'),
    entry('/credentials/'),
    entry('/privacy/'),
    entry('/terms/'),
  ];
}

export function getServiceUrls(): SitemapUrl[] {
  return [
    entry('/services/'),
    entry('/services/transport-planning-and-engineering/'),
    entry('/services/awareness/'),
    entry('/services/traffic-engineering/'),
    entry('/services/traffic-impact-assessment/'),
    entry('/services/mobility-planning/'),
    entry('/services/low-emission-transport/'),
    entry('/services/road-safety-engineering/'),
    entry('/services/data-analytics/'),
  ];
}

export async function getProjectUrls(): Promise<SitemapUrl[]> {
  const projects = await getCollection('projects');
  return [
    entry('/projects/'),
    ...projects.map((project) => entry(
      `/projects/${project.slug}/`,
      project.data.updated?.toISOString().slice(0, 10),
    )),
  ];
}

type SanityArticle = {
  slug: string;
  date?: string;
  updatedAt?: string;
};

export async function getInsightUrls(): Promise<SitemapUrl[]> {
  const localArticles = await getCollection('articles');

  let sanityArticles: SanityArticle[] = [];
  try {
    sanityArticles = await sanityClient.fetch<SanityArticle[]>(`
      *[_type == "article" && defined(slug.current)] {
        "slug": slug.current,
        "date": date,
        "updatedAt": _updatedAt
      }
    `);
  } catch {
    sanityArticles = [];
  }

  const urls = new Map<string, SitemapUrl>();
  urls.set('/insights/', entry('/insights/'));

  for (const article of localArticles) {
    urls.set(article.slug, entry(
      `/insights/${article.slug}/`,
      (article.data.updated ?? article.data.date).toISOString().slice(0, 10),
    ));
  }

  // Sanity is the publishing source of truth when the same slug exists there.
  for (const article of sanityArticles) {
    if (!article.slug) continue;
    const lastmod = article.updatedAt ?? article.date;
    urls.set(article.slug, entry(
      `/insights/${article.slug}/`,
      lastmod ? lastmod.slice(0, 10) : undefined,
    ));
  }

  return [...urls.values()];
}
