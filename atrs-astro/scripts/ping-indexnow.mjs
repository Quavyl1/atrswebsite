// Pings IndexNow with URLs from the built sitemap, or explicit URLs passed as arguments.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = 'atrseng.co.ke';
const KEY = 'c7f9208a8e1b4b1c93a02e64d7e1f58a';
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(scriptDir, '../dist');

function locations(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
}

function urlsFromBuiltSitemap() {
  const indexPath = path.join(distDir, 'sitemap.xml');
  if (!existsSync(indexPath)) return [];

  const indexXml = readFileSync(indexPath, 'utf8');
  const urls = new Set();

  for (const child of locations(indexXml)) {
    const childPath = path.join(distDir, new URL(child).pathname);
    if (!existsSync(childPath)) continue;
    for (const url of locations(readFileSync(childPath, 'utf8'))) urls.add(url);
  }

  return [...urls];
}

async function urlsFromLiveSitemap() {
  const response = await fetch(`https://${HOST}/sitemap.xml`);
  if (!response.ok) throw new Error(`Sitemap request failed: HTTP ${response.status}`);
  const indexXml = await response.text();
  const urls = new Set();

  for (const child of locations(indexXml)) {
    const childResponse = await fetch(child);
    if (!childResponse.ok) continue;
    for (const url of locations(await childResponse.text())) urls.add(url);
  }

  return [...urls];
}

async function collectUrls() {
  const args = process.argv.slice(2).filter(Boolean);
  if (args.length) return args;

  const built = urlsFromBuiltSitemap();
  if (built.length) return built;

  return urlsFromLiveSitemap();
}

async function ping() {
  try {
    const urlList = [...new Set(await collectUrls())]
      .filter((url) => new URL(url).hostname === HOST);

    if (!urlList.length) {
      console.warn('IndexNow skipped: no sitemap URLs found.');
      return;
    }

    // IndexNow accepts up to 10,000 URLs per request; this site is far below that.
    const response = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: HOST,
        key: KEY,
        keyLocation: `https://${HOST}/${KEY}.txt`,
        urlList,
      }),
    });

    console.log(`IndexNow notified ${urlList.length} URLs: HTTP ${response.status}`);
  } catch (error) {
    // Search indexing must never fail an otherwise successful production build.
    console.warn('IndexNow ping skipped:', error instanceof Error ? error.message : error);
  }
}

await ping();
