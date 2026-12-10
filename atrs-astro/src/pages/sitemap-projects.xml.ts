import { getProjectUrls, renderSitemap } from '../lib/sitemap-data';

export const prerender = true;

export async function GET() {
  return renderSitemap(await getProjectUrls());
}
