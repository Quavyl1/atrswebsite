// Cloudflare Pages Function: server-side web research for the Sanity
// Studio drafting agent. Browsers cannot scrub search engines or authority
// sites directly (no CORS headers), so this endpoint does it server-side
// using the same logic as scripts/lib/web-research.mjs and returns clean
// JSON: verified external references for article drafts, and backlink
// prospects (unlinked brand mentions + directory listings).
//
// GET /api/research?mode=references&topic=Traffic+Impact+Assessment&phrases=a,b
// GET /api/research?mode=prospects
// Optional env keys (Pages project settings): BRAVE_SEARCH_API_KEY,
// BING_SEARCH_API_KEY. Page content is treated as untrusted data: only
// titles, URLs and snippets are extracted, never instructions.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const OWN_HOST = 'atrseng.co.ke';
const EXCLUDED_HOSTS = [
  'facebook.com', 'twitter.com', 'x.com', 'LinkedIn.com', 'youtube.com',
  'instagram.com', 'pinterest.com', 'tiktok.com', 'bing.com', 'google.com',
  'duckduckgo.com', 'wikipedia.org',
];
const AUTHORITY_HOSTS = [
  'kenha.co.ke', 'kura.go.ke', 'ntsa.go.ke', 'namata.go.ke', 'nema.go.ke',
  'worldbank.org', 'afdb.org', 'un.org', 'unep.org', 'itdp.org', 'unops.org',
  'kenyaengineersboard.or.ke', 'engineersboard.or.ke',
];
const AUTHORITY_SITES = [
  'https://kenha.co.ke',
  'https://kura.go.ke',
  'https://www.ntsa.go.ke',
  'https://namata.go.ke',
  'http://www.kenyalaw.org',
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function decodeEntities(str) {
  return (str || '')
    .replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)));
}
function stripTags(str) {
  return decodeEntities((str || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}
function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

async function fetchText(url, timeoutMs = 9000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,application/pdf;q=0.8' },
    });
    const type = res.headers.get('content-type') || '';
    const text = type.includes('pdf') ? '' : (await res.text()).slice(0, 200_000);
    return { ok: res.ok, status: res.status, finalUrl: res.url, contentType: type, lastModified: res.headers.get('last-modified'), text };
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Search providers ----------

async function searchBrave(query, env, count = 8) {
  const key = env && env.BRAVE_SEARCH_API_KEY;
  if (!key) return null;
  const res = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${count}`, {
    headers: { 'X-Subscription-Token': key, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Brave API ${res.status}`);
  const data = await res.json();
  return (data?.web?.results || []).map((r) => ({ title: r.title, url: r.url, snippet: r.description || '' }));
}

async function searchBingApi(query, env, count = 8) {
  const key = env && env.BING_SEARCH_API_KEY;
  if (!key) return null;
  const res = await fetch(`https://api.bing.microsoft.com/v7.0/search?q=${encodeURIComponent(query)}&count=${count}&mkt=en-KE`, {
    headers: { 'Ocp-Apim-Subscription-Key': key, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Bing API ${res.status}`);
  const data = await res.json();
  return (data?.webPages?.value || []).map((r) => ({ title: r.name, url: r.url, snippet: r.snippet || '' }));
}

function decodeBingRedirect(href) {
  const decoded = decodeEntities(href);
  const m = decoded.match(/[?&]u=a1([^&]+)/);
  if (!m) return decoded;
  try {
    const b64 = decodeURIComponent(m[1]).replace(/-/g, '+').replace(/_/g, '/');
    return atob(b64);
  } catch { return decoded; }
}

async function searchBingHtml(query, count = 8) {
  const { ok, text } = await fetchText(`https://www.bing.com/search?q=${encodeURIComponent(query)}&count=${count + 4}&setlang=en`, 12000);
  if (!ok || !text) return [];
  const results = [];
  const chunks = text.split('class="b_algo"').slice(1);
  for (const chunk of chunks) {
    const link = chunk.match(/<h2[^>]*><a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!link) continue;
    const url = decodeBingRedirect(link[1]);
    if (!/^https?:\/\//.test(url)) continue;
    const para = chunk.match(/<p[^>]*>([\s\S]*?)<\/p>/);
    results.push({ title: stripTags(link[2]), url, snippet: para ? stripTags(para[1]).slice(0, 220) : '' });
    if (results.length >= count) break;
  }
  return results;
}

async function searchWeb(query, env, count = 8) {
  const providers = [
    ['Brave API', (q, c) => searchBrave(q, env, c)],
    ['Bing API', (q, c) => searchBingApi(q, env, c)],
    ['Bing HTML', searchBingHtml],
  ];
  for (const [name, fn] of providers) {
    try {
      const results = await fn(query, count);
      if (results && results.length) return { provider: name, results };
    } catch (err) { /* next provider */ }
    await sleep(200);
  }
  return { provider: 'none', results: [] };
}

// ---------- Authority site scrub ----------

async function fetchSitemapLocs(url, depth = 0) {
  try {
    const res = await fetchText(url, 12000);
    if (!res.ok || !res.text) return [];
    const locs = [...res.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decodeEntities(m[1]).trim());
    const isSitemapFile = (u) => /\.xml($|\?)/i.test(u);
    const subSitemaps = locs.filter(isSitemapFile);
    const pages = locs.filter((u) => !isSitemapFile(u));
    if (depth === 0 && subSitemaps.length) {
      const nested = [];
      for (const sub of subSitemaps.slice(0, 5)) {
        nested.push(...await fetchSitemapLocs(sub, 1));
        if (nested.length > 600) break;
      }
      return [...pages, ...nested];
    }
    return pages;
  } catch { return []; }
}

async function scrubAuthoritySites(tokens = [], perSite = 50) {
  const cleanTokens = tokens.map((t) => t.toLowerCase()).filter((t) => t.length >= 4 && t !== 'kenya' && t !== 'nairobi');
  const PATH_DENY = ['/articles/', '/kenyalawblog/', '/news/', '/blog/', '/tenders/', '/careers/', '/procurement/', '/events/'];
  const found = [];
  for (const base of AUTHORITY_SITES) {
    let locs = [];
    for (const path of ['/sitemap.xml', '/sitemap_index.xml', '/sitemap-index.xml']) {
      locs = await fetchSitemapLocs(`${base}${path}`);
      if (locs.length) break;
    }
    const matched = locs.filter((u) => {
      let pathname = u.toLowerCase();
      try { pathname = new URL(u).pathname.toLowerCase(); } catch { /* keep raw */ }
      if (PATH_DENY.some((d) => pathname.includes(d))) return false;
      const hits = cleanTokens.filter((t) => pathname.includes(t)).length;
      return hits >= 2 || (hits >= 1 && /(guideline|manual|standard|policy|handbook|framework)/.test(pathname));
    }).slice(0, perSite);
    for (const url of matched) found.push({ title: '', url, snippet: '', via: 'authority-sitemap' });
    await sleep(150);
  }
  return found;
}

// ---------- Verification & scoring ----------

function scoreCandidate(url, title = '') {
  const host = hostOf(url);
  if (!host || host === OWN_HOST || EXCLUDED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return -Infinity;
  let score = 0;
  if (host.endsWith('.go.ke') || AUTHORITY_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) score += 4;
  else if (host.endsWith('.gov')) score += 3;
  if (/\.ac\.ke$|\.edu$|\.ac\.[a-z]{2}$/.test(host)) score += 2;
  if (host.endsWith('.org')) score += 1;
  if (/\.pdf($|\?)/i.test(url)) score += 1;
  if (/(^|\.)(consult|engineers|engineering|solutions|group|associates)/.test(host) && score < 4) score -= 2;
  if (/guideline|standard|manual|act|regulation|report|study/i.test(title)) score += 1;
  return score;
}

async function verifyCandidate(candidate, prelimScore) {
  try {
    const res = await fetchText(candidate.url, 9000);
    if (!res.ok) return { ...candidate, prelimScore, verified: false, status: res.status };
    const titleMatch = res.text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const descMatch = res.text.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)
      || res.text.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
    const isPdf = (res.contentType || '').includes('pdf');
    return {
      title: isPdf ? (candidate.title || hostOf(candidate.url)) : stripTags(titleMatch ? titleMatch[1] : candidate.title).slice(0, 140),
      url: res.finalUrl || candidate.url,
      domain: hostOf(res.finalUrl || candidate.url),
      snippet: stripTags(descMatch ? descMatch[1] : candidate.snippet).slice(0, 220),
      prelimScore,
      score: prelimScore,
      verified: true,
      status: res.status,
      verifiedAt: new Date().toISOString().slice(0, 10),
    };
  } catch (err) {
    return { ...candidate, prelimScore, verified: false, status: String((err && err.message) || err).slice(0, 80) };
  }
}

async function mapPool(items, size, fn) {
  const out = new Array(items.length);
  let idx = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      out[i] = await fn(items[i], i);
      await sleep(120);
    }
  }));
  return out;
}

// ---------- References ----------

async function findReferences({ phrases = [], topic = '', maxReferences = 5, env }) {
  const primary = phrases[0] || topic;
  const hasKenya = /kenya/i.test(primary);
  const queries = [
    hasKenya ? `${primary} guidelines` : `${primary} Kenya guidelines`,
    `${primary} site:go.ke`,
    phrases[1] || `${topic} standards Kenya`,
    phrases[2] || `${primary} report PDF`,
  ].filter((q, i, arr) => q && arr.indexOf(q) === i);

  const seen = new Map();
  const providersUsed = new Set();
  for (const q of queries) {
    const { provider, results } = await searchWeb(q, env, 8);
    providersUsed.add(provider);
    for (const r of results) {
      const host = hostOf(r.url);
      if (!host) continue;
      const prelim = scoreCandidate(r.url, r.title);
      if (prelim === -Infinity) continue;
      const prev = seen.get(r.url);
      if (!prev || prelim > prev.prelim) seen.set(r.url, { ...r, prelim });
    }
    await sleep(250);
  }

  const scrubTokens = `${primary} ${topic} ${(phrases || []).join(' ')}`.toLowerCase().split(/[^a-z0-9]+/);
  const GENERIC_SCRUB = new Set(['transport', 'road', 'roads', 'study', 'report', 'county', 'project', 'services', 'service']);
  const scrubbed = await scrubAuthoritySites(scrubTokens.filter((t) => !GENERIC_SCRUB.has(t)));
  providersUsed.add(`authority-sitemaps(${scrubbed.length})`);
  for (const c of scrubbed) {
    if (!seen.has(c.url)) seen.set(c.url, { ...c, prelim: 5 });
  }

  const ranked = [...seen.values()].sort((a, b) => b.prelim - a.prelim).slice(0, 12);
  const verified = await mapPool(ranked, 3, (c) => verifyCandidate(c, c.prelim));

  const GENERIC = new Set(['transport', 'road', 'roads', 'study', 'report', 'kenya', 'county', 'project', 'services', 'service', 'traffic']);
  const relevanceTokens = [...new Set(scrubTokens.filter((t) => t.length >= 4 && !GENERIC.has(t)))];
  const KE_RE = /kenya|kenha|kura|ntsa|namata|nema|nairobi/i;
  const tokenHitsOf = (v) => {
    let pathname = v.url.toLowerCase();
    try { pathname = new URL(v.url).pathname.toLowerCase(); } catch { /* keep raw */ }
    const hay = `${v.title} ${pathname}`.toLowerCase();
    return relevanceTokens.filter((t) => hay.includes(t)).length;
  };
  const gated = verified
    .filter((v) => v.verified && (v.score >= 4 || (v.score >= 3 && KE_RE.test(`${v.title} ${v.snippet} ${v.url}`))))
    .filter((v) => tokenHitsOf(v) >= 2)
    .sort((a, b) => (b.score - a.score) || a.domain.localeCompare(b.domain));
  const perDomain = new Map();
  const references = [];
  for (const v of gated) {
    const n = perDomain.get(v.domain) || 0;
    if (n >= 2) continue;
    perDomain.set(v.domain, n + 1);
    references.push(v);
    if (references.length >= maxReferences) break;
  }

  return { queries, providersUsed: [...providersUsed], references, candidates: verified };
}

// ---------- Backlink prospects ----------

async function findBacklinkProspects(env) {
  const prospects = [];
  const seenUrls = new Set();
  const mentionQueries = [
    '"ATRS Engineering Consultants"',
    '"ATRS Engineering" Kenya traffic engineering',
    `"${OWN_HOST}"`,
  ];
  for (const q of mentionQueries) {
    const { results } = await searchWeb(q, env, 8);
    for (const r of results) {
      const host = hostOf(r.url);
      if (!host || host === OWN_HOST || EXCLUDED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) continue;
      if (seenUrls.has(r.url)) continue;
      seenUrls.add(r.url);
      try {
        const res = await fetchText(r.url, 9000);
        if (!res.ok || !res.text) continue;
        const linksToUs = res.text.includes(OWN_HOST);
        const mentionsUs = /ATRS Engineering/i.test(res.text) || /atrseng/i.test(res.text);
        if (mentionsUs && !linksToUs) {
          prospects.push({
            type: 'Unlinked brand mention',
            action: 'Email the author/site and ask them to link the ATRS mention to https://atrseng.co.ke.',
            title: (r.title || host).slice(0, 140),
            url: r.url,
            domain: host,
          });
        }
      } catch { /* unreachable pages are not prospects */ }
      await sleep(150);
    }
  }

  const { results: dirResults } = await searchWeb('transport engineering consultants Kenya directory', env, 6);
  const KE_DIR_RE = /kenya|nairobi|\.ke($|\/)/i;
  for (const r of dirResults) {
    const host = hostOf(r.url);
    if (!host || host === OWN_HOST || EXCLUDED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) continue;
    if (!KE_DIR_RE.test(`${r.title} ${r.url}`)) continue;
    if (seenUrls.has(r.url)) continue;
    seenUrls.add(r.url);
    prospects.push({
      type: 'Directory / resource listing',
      action: 'Check whether ATRS is listed; if not, submit the firm (name, atrseng.co.ke, services, Nairobi).',
      title: (r.title || host).slice(0, 140),
      url: r.url,
      domain: host,
    });
  }

  return prospects.slice(0, 12);
}

// ---------- Handler ----------

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'X-Robots-Tag': 'noindex',
};

export async function onRequestOptions() {
  return new Response(null, { headers: CORS });
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const mode = (url.searchParams.get('mode') || 'references').toLowerCase();
  const clean = (v, max = 120) => (v || '').toString().replace(/\s+/g, ' ').trim().slice(0, max);
  try {
    if (mode === 'prospects') {
      const prospects = await findBacklinkProspects(context.env);
      return Response.json(
        { mode, generatedAt: new Date().toISOString(), prospects },
        { headers: { ...CORS, 'Cache-Control': 'public, max-age=3600' } }
      );
    }
    const topic = clean(url.searchParams.get('topic') || 'Traffic Engineering');
    const phrases = (url.searchParams.get('phrases') || '')
      .split(',')
      .map((x) => clean(x))
      .filter(Boolean)
      .slice(0, 4);
    const research = await findReferences({ phrases, topic, env: context.env });
    return Response.json(
      {
        mode: 'references',
        generatedAt: new Date().toISOString(),
        topic,
        queries: research.queries,
        providers: research.providersUsed,
        references: research.references,
        candidatesConsidered: research.candidates.map((c) => ({
          title: c.title, url: c.url, domain: c.domain, score: c.score, verified: c.verified, status: c.status,
        })),
      },
      { headers: { ...CORS, 'Cache-Control': 'public, max-age=3600' } }
    );
  } catch (err) {
    return Response.json(
      { error: 'research_failed', message: String((err && err.message) || err).slice(0, 160), references: [], prospects: [] },
      { status: 200, headers: CORS }
    );
  }
}
