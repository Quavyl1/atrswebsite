import { getInsightUrls, renderSitemap } from '../lib/sitemap-data';

export const prerender = true;

export async function GET() {
  return renderSitemap(await getInsightUrls());
}
