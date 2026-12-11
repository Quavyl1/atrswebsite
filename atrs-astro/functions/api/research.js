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
  'https://www.worldbank.org',
  'https://www.itdp.org',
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

// ---------- Topic ideation & content research ----------
// Topic suggestions come from what is actually ranking for the selected
// service discipline. Relatable-article research extracts STRUCTURE ONLY
// (headings, questions, claims to verify) from top articles so our draft
// can be rewired: same reader questions, fresh original ATRS writing.
// No prose is copied; extracted claims are flagged for verification.

const SERVICE_SEEDS = {
  'Traffic Impact Assessment': ['traffic impact assessment Kenya requirements', 'when is a TIA required in Kenya', 'traffic impact assessment process Kenya'],
  'Road Safety Engineering': ['road safety audit stages', 'blackspot study Kenya roads', 'road safety audit requirements Kenya'],
  'Transport and Mobility Planning': ['BRT planning African cities', 'sustainable urban mobility plan guide', 'public transport planning Kenya'],
  'Transport Planning and Engineering': ['transport planning Kenya corridors', 'highway planning study Kenya', 'transport master plan guide'],
  'Traffic Engineering and Operations': ['traffic surveys turning movement counts', 'junction capacity analysis SIDRA', 'traffic data collection methods'],
  'Sustainable and Low-Emission Transport': ['electric bus transition Africa', 'low emission transport Kenya', 'transport greenhouse gas emissions inventory'],
  'Awareness and Behaviour Change': ['road safety awareness campaign effectiveness', 'school road safety programme', 'behaviour change road safety'],
  'Data, Analytics and Advisory': ['traffic data analytics transport planning', 'axle load survey ESAL analysis', 'transport cost benefit analysis HDM-4'],
};

function cleanSuggestionTitle(title = '') {
  let t = stripTags(title).replace(/\s+/g, ' ').trim();
  // Cut site-name suffixes: "Guide to X | SiteName", "Guide to X - SiteName"
  const parts = t.split(/\s+[|\-–—]\s+/);
  if (parts.length > 1 && parts[0].length >= 25) t = parts[0];
  return t.slice(0, 120);
}

const TOPIC_VARIANTS = [
  ['guide Kenya', 'how to', 'best practices'],
  ['challenges Kenya', 'case study', 'checklist'],
  ['costs and process Kenya', 'common mistakes', 'examples Kenya'],
  ['regulations Kenya', 'for developers', 'step by step'],
];

async function findTopicSuggestions({ service = '', env, variant = 0 }) {
  const variantSeeds = TOPIC_VARIANTS[Math.abs(variant) % TOPIC_VARIANTS.length].map((suffix) => `${service} ${suffix}`);
  const seeds = [...new Set([`${service} Kenya`, ...(SERVICE_SEEDS[service] || [`${service} guide`, `${service} how to`]), ...variantSeeds])];
  const pool = [];
  for (const q of seeds) {
    const { results } = await searchWeb(q, env, 8);
    for (const r of results) pool.push({ ...r, foundBy: q });
    await sleep(250);
  }
  // Distinctive tokens of this discipline: a suggested title must share at
  // least two, otherwise region-skewed search results pollute the list.
  const GENERIC_T = new Set(['transport', 'road', 'roads', 'study', 'report', 'kenya', 'county', 'project', 'services', 'service', 'traffic', 'guide', 'guides']);
  const svcTokens = [...new Set(`${service} ${seeds.join(' ')}`.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !GENERIC_T.has(t)))];
  const seenNorm = new Set();
  const suggestions = [];
  for (const r of pool) {
    const host = hostOf(r.url);
    if (!host || host === OWN_HOST || EXCLUDED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) continue;
    const title = cleanSuggestionTitle(r.title);
    if (title.length < 25 || title.length > 115) continue;
    if (/^(home|welcome|index)\b/i.test(title)) continue;
    const titleTokens = title.toLowerCase().split(/[^a-z0-9]+/);
    if (svcTokens.filter((t) => titleTokens.includes(t)).length < 2) continue;
    const norm = title.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).slice(0, 4).join(' ');
    if (seenNorm.has(norm)) continue;
    seenNorm.add(norm);
    let score = Math.max(0, scoreCandidate(r.url, r.title));
    if (/\?|^(how|when|what|why|which)\b/i.test(title)) score += 1;
    const keyword = title.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().split(' ').slice(0, 6).join(' ');
    const intent = /cost|price|requirements|process|approval|consultant|company|firm/i.test(title)
      ? 'Commercial investigation (comparing / commissioning)'
      : 'Informational (reader wants to learn)';
    const isAuthority = score >= 4;
    suggestions.push({
      topic: title,
      keyword,
      intent,
      score,
      sourceTitle: title,
      sourceUrl: r.url,
      domain: host,
      angle: isAuthority
        ? 'State the official rules, then add the worked steps, worked example and ATRS project evidence the official page lacks.'
        : 'Rewire it: keep the questions readers are searching for, but answer them with Kenyan authority steps, your own structure and ATRS project evidence. Fresh writing, no copied text.',
    });
  }
  // Mine topics from authority page slugs (KeNHA, KURA, NTSA, NaMATA...):
  // deterministic and Kenya-relevant even when search is region-skewed.
  try {
    const scrubbed = await scrubAuthoritySites(svcTokens);
    for (const c of scrubbed.slice(0, 10)) {
      let segment = '';
      try { segment = new URL(c.url).pathname.split('/').filter(Boolean).pop() || ''; } catch { /* ignore */ }
      const words = segment.replace(/\.[a-z]+$/i, '').split(/[^a-z0-9]+/i).filter((w) => w.length > 2 && !/^\d+$/.test(w));
      if (words.length < 3 || words.length > 10) continue;
      const topic = words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      const norm = topic.toLowerCase().split(/\s+/).slice(0, 4).join(' ');
      if (seenNorm.has(norm)) continue;
      seenNorm.add(norm);
      suggestions.push({
        topic,
        keyword: words.join(' ').toLowerCase(),
        intent: 'Informational (reader wants to learn)',
        score: 5,
        sourceTitle: topic,
        sourceUrl: c.url,
        domain: hostOf(c.url),
        angle: 'Official-source topic: explain it in plain language, add the worked steps and ATRS project evidence.',
      });
    }
  } catch { /* suggestions from search still stand */ }

  return suggestions.sort((a, b) => b.score - a.score).slice(0, 14);
}

function extractOutline(html = '', sourceUrl = '') {
  const titleM = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const headings = [];
  const hRe = /<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let m;
  while ((m = hRe.exec(html)) && headings.length < 24) {
    const text = stripTags(m[2]).slice(0, 130);
    if (text.length >= 4 && !headings.some((h) => h.text === text)) headings.push({ level: Number(m[1]), text });
  }
  // Questions: interrogative headings + FAQPage JSON-LD question names
  const questions = [];
  for (const h of headings) {
    if (/\?\s*$/.test(h.text) || /^(how|what|when|why|who|which|can|do|does|is|are)\b/i.test(h.text)) {
      if (!questions.includes(h.text)) questions.push(h.text);
    }
  }
  const ldRe = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  while ((m = ldRe.exec(html))) {
    try {
      const data = JSON.parse(m[1]);
      const items = Array.isArray(data) ? data : [data];
      for (const item of items) {
        if (item && item['@type'] === 'FAQPage' && Array.isArray(item.mainEntity)) {
          for (const q of item.mainEntity) {
            if (q && q.name && !questions.includes(q.name)) questions.push(String(q.name).slice(0, 160));
          }
        }
      }
    } catch { /* malformed JSON-LD is common; ignore */ }
  }
  // First sentence under several headings: research notes, not copy.
  const points = [];
  const pRe = /<p[^>]*>([\s\S]*?)<\/p>/gi;
  while ((m = pRe.exec(html)) && points.length < 10) {
    const text = stripTags(m[1]);
    if (text.length < 60) continue;
    const sentence = text.split(/(?<=\.)\s+/)[0].slice(0, 180);
    if (sentence.length >= 50 && !points.includes(sentence)) points.push(sentence);
  }
  // Numeric claims are extracted only as items to verify, never to reuse.
  const claims = [];
  const plain = stripTags(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' '));
  const claimRe = /[^.!?]*\b(KES|KSh|USD|\$)\s?[\d,]+[^.!?]*[.!?]|[^.!?]*\b\d+(\.\d+)?\s?(%|km|vehicles|days|weeks|months|junctions|trips)[^.!?]*[.!?]/gi;
  while ((m = claimRe.exec(plain)) && claims.length < 8) {
    const c = m[0].replace(/\s+/g, ' ').trim().slice(0, 180);
    if (c.length >= 30 && /[{};]/.test(c)) continue; // CSS/JS residue, not prose
    if (!claims.includes(c)) claims.push(c);
  }
  const wordCount = plain.split(/\s+/).filter(Boolean).length;
  return {
    sourceUrl,
    domain: hostOf(sourceUrl),
    title: stripTags(titleM ? titleM[1] : '').slice(0, 140),
    headings,
    questions: questions.slice(0, 10),
    points,
    claimsToVerify: claims,
    wordCount,
  };
}

async function researchContent({ url = '', query = '', env }) {
  if (url) {
    const host = hostOf(url);
    if (!host || host === OWN_HOST) throw new Error('Provide an external article URL (not atrseng.co.ke).');
    const res = await fetchText(url, 12000);
    if (!res.ok || !res.text) throw new Error(`Could not fetch that article (HTTP ${res.status}).`);
    return { mode: 'content', articles: [extractOutline(res.text, res.finalUrl || url)] };
  }
  const { results } = await searchWeb(query, env, 6);
  // Region-skewed engines return homonym junk (BRT = a tax board in
  // Philadelphia). Only outline articles whose title and headings actually
  // share the query's subject tokens.
  const GENERIC_Q = new Set(['transport', 'road', 'roads', 'study', 'report', 'kenya', 'county', 'project', 'services', 'service']);
  const qTokens = [...new Set(query.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !GENERIC_Q.has(t)))];
  const articles = [];
  for (const r of results) {
    const host = hostOf(r.url);
    if (!host || host === OWN_HOST || EXCLUDED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) continue;
    try {
      const res = await fetchText(r.url, 10000);
      if (res.ok && res.text) {
        const outline = extractOutline(res.text, res.finalUrl || r.url);
        const hay = `${outline.title} ${outline.headings.map((h) => h.text).join(' ')}`.toLowerCase();
        if (qTokens.filter((t) => hay.includes(t)).length >= 2) articles.push(outline);
      }
    } catch { /* skip unreachable */ }
    if (articles.length >= 2) break;
    await sleep(200);
  }
  return { mode: 'content', articles };
}

// ---------- Title analysis: keyword, SERP, publication type ----------

function classifyResult(r) {
  const host = hostOf(r.url);
  const t = `${r.title} ${r.url}`.toLowerCase();
  if (/\.pdf($|\?)/i.test(r.url)) return 'PDF document';
  if (host.includes('youtube') || host.includes('vimeo')) return 'Video';
  if (host.endsWith('.go.ke') || AUTHORITY_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return 'Authority page';
  if (/(news|nation|daily|standardmedia|press)/.test(host) || /announces|launches|unveils|says today/i.test(r.title)) return 'News';
  if (/guideline|guidelines|manual|standard|how to|guide|checklist|requirements|process/i.test(t)) return 'Guide';
  if (/(consult|engineering|solutions|group|associates)/.test(host)) return 'Firm/service page';
  return 'Article';
}

function extractKeywordSuggestions(titles, service) {
  const STOP = new Set(['and', 'the', 'for', 'with', 'how', 'what', 'when', 'why', 'who', 'into', 'from', 'that', 'this', 'are', 'our', 'your', 'you', 'can', 'all', 'guide', 'guides']);
  // Only distinctive discipline tokens qualify a phrase (impact, safety,
  // audit...). Generic words like "traffic" let region-skewed junk win.
  const GENERIC_K = new Set(['transport', 'traffic', 'road', 'roads', 'county', 'project', 'services', 'service']);
  const WEAK_K = new Set(['stages', 'stage', 'process', 'required', 'using', 'used', 'use']);
  const svcTokens = [...new Set(`${service} ${(SERVICE_SEEDS[service] || []).join(' ')}`.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !STOP.has(t) && !GENERIC_K.has(t)))];
  const counts = new Map();
  for (const title of titles) {
    const words = title.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
    for (let n = 2; n <= 4; n++) {
      for (let i = 0; i + n <= words.length; i++) {
        const phrase = words.slice(i, i + n).join(' ');
        if (!svcTokens.some((t) => phrase.includes(t) && !WEAK_K.has(t)) && !phrase.includes('kenya')) continue;
        const entry = counts.get(phrase) || { keyword: phrase, mentions: 0 };
        entry.mentions += 1 + (n - 2) * 0.25 + (phrase.includes('kenya') ? 0.75 : 0);
        counts.set(phrase, entry);
      }
    }
  }
  return [...counts.values()]
    .filter((k) => k.mentions >= 1.5)
    .sort((a, b) => b.mentions - a.mentions)
    .slice(0, 6)
    .map((k) => ({ keyword: k.keyword, mentions: Math.round(k.mentions * 10) / 10 }));
}

async function analyzeTopic({ title = '', service = '', env }) {
  const cleanTitle = title.replace(/\s+/g, ' ').trim().replace(/\?+$/, '');
  // Search engines parse long question titles literally (grammar pages for
  // "does", traffic cams for "traffic"). Query the subject core instead.
  const STOPQ = new Set(['when', 'does', 'what', 'how', 'why', 'which', 'who', 'can', 'should', 'the', 'a', 'an', 'in', 'on', 'for', 'to', 'of', 'and', 'is', 'are', 'do']);
  const coreWords = cleanTitle.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter((w) => w.length > 2 && !STOPQ.has(w));
  const coreQuery = coreWords.slice(0, 7).join(' ');
  const queries = [...new Set([coreQuery, ...((SERVICE_SEEDS[service] || [`${service} Kenya`]).slice(0, 2))])];
  const seen = new Set();
  const pooled = [];
  for (const q of queries) {
    const { results } = await searchWeb(q, env, 8);
    for (const r of results) {
      if (!r.url || seen.has(r.url)) continue;
      const host = hostOf(r.url);
      if (!host || host === OWN_HOST || EXCLUDED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) continue;
      seen.add(r.url);
      pooled.push(r);
    }
    await sleep(250);
  }
  const perDomain = new Map();
  const topResults = [];
  for (const r of pooled) {
    const host = hostOf(r.url);
    const n = perDomain.get(host) || 0;
    if (n >= 2) continue;
    perDomain.set(host, n + 1);
    topResults.push({ position: topResults.length + 1, title: cleanSuggestionTitle(r.title) || r.title, url: r.url, domain: host, type: classifyResult(r) });
    if (topResults.length >= 10) break;
  }

  // Drop region-skewed homonym results (dictionaries for "does", traffic
  // cams for "traffic") before analysing the SERP or mining keywords.
  const relTokens = [...new Set(`${service} ${(SERVICE_SEEDS[service] || []).join(' ')}`.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !STOPQ.has(t) && !['transport', 'traffic', 'road', 'roads', 'county', 'project', 'services', 'service', 'development'].includes(t)))];
  const WEAK_R = new Set(['stages', 'stage', 'process', 'required', 'using', 'used', 'use']);
  const serpResults = topResults.filter((r) => {
    const hay = `${r.title} ${r.url}`.toLowerCase();
    const hits = relTokens.filter((t) => hay.includes(t));
    return hits.some((t) => !WEAK_R.has(t)) || hits.length >= 2;
  });
  const droppedCount = topResults.length - serpResults.length;

  let keywordSuggestions = extractKeywordSuggestions(serpResults.map((r) => r.title), service);
  if (!keywordSuggestions.length) {
    keywordSuggestions = (SERVICE_SEEDS[service] || [`${service} Kenya`]).slice(0, 3).map((k) => ({ keyword: k.toLowerCase(), mentions: 0 }));
  }
  const seedKeyword = (SERVICE_SEEDS[service] || [])[0] || '';
  const primaryKeyword = (keywordSuggestions[0] && keywordSuggestions[0].keyword)
    || seedKeyword.toLowerCase()
    || cleanTitle.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).slice(0, 6).join(' ');
  const kwWords = primaryKeyword.split(/\s+/).filter((w) => w.length > 2);
  const exactKeywordTitles = serpResults.filter((r) => {
    const t = r.title.toLowerCase();
    return kwWords.length > 0 && kwWords.every((w) => t.includes(w));
  }).length;

  const types = {};
  for (const r of serpResults) types[r.type] = (types[r.type] || 0) + 1;
  const typeSummary = Object.entries(types).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} ${k.toLowerCase()}${v > 1 ? 's' : ''}`).join(', ');
  const pdfCount = serpResults.filter((r) => r.type === 'PDF document').length;
  const videoCount = serpResults.filter((r) => r.type === 'Video').length;

  const today = new Date().toISOString().slice(0, 10);
  const serpNote = [
    `Web research SERP check for "${cleanTitle}" (${today}), via atrseng.co.ke research endpoint.`,
    serpResults.length
      ? `Top ${serpResults.length} relevant results reviewed (${droppedCount} off-topic results discarded). Page types winning: ${typeSummary || 'mixed'}. ${exactKeywordTitles} of ${serpResults.length} titles contain the exact keyword "${primaryKeyword}"${exactKeywordTitles === 0 ? ' — an exact keyword-first title is an opening' : ''}. Non-text features to match or beat: ${pdfCount} PDF(s), ${videoCount} video(s).`
      : 'Search returned no usable relevant results this run (region-limited without an API key); check the top 10 manually before publishing.',
    ...serpResults.slice(0, 5).map((r) => `${r.position}. ${r.title} (${r.domain}, ${r.type})`),
    'Gap to exploit: answer first in plain language, cite Kenyan authority steps, and add ATRS project evidence the ranking pages lack.',
  ].join('\n');

  const suggestedPubType = (types['Guide'] || 0) >= 3
    ? 'Practical engineering guide'
    : (types['Authority page'] || 0) >= 3
    ? 'Policy and regulatory analysis'
    : null;

  return { primaryKeyword, keywordSuggestions, serp: { query: cleanTitle, results: serpResults, dropped: droppedCount, exactKeywordTitles, types }, serpNote, suggestedPubType };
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
    if (mode === 'analyze') {
      const title = clean(url.searchParams.get('title') || '', 160);
      const service = clean(url.searchParams.get('service') || 'Traffic Impact Assessment', 80);
      if (!title) {
        return Response.json({ error: 'missing_title' }, { status: 200, headers: CORS });
      }
      const analysis = await analyzeTopic({ title, service, env: context.env });
      return Response.json(
        { mode, generatedAt: new Date().toISOString(), ...analysis },
        { headers: { ...CORS, 'Cache-Control': 'public, max-age=1800' } }
      );
    }
    if (mode === 'topics') {
      const service = clean(url.searchParams.get('service') || 'Traffic Impact Assessment', 80);
      const variant = Number.parseInt(url.searchParams.get('variant') || '0', 10) || 0;
      const suggestions = await findTopicSuggestions({ service, env: context.env, variant });
      return Response.json(
        { mode, generatedAt: new Date().toISOString(), service, suggestions },
        { headers: { ...CORS, 'Cache-Control': 'public, max-age=1800' } }
      );
    }
    if (mode === 'content') {
      const targetUrl = clean(url.searchParams.get('url') || '', 400);
      const query = clean(url.searchParams.get('q') || '', 140);
      if (!targetUrl && !query) {
        return Response.json({ error: 'missing_url_or_query', articles: [] }, { status: 200, headers: CORS });
      }
      const content = await researchContent({ url: targetUrl, query, env: context.env });
      return Response.json(
        { ...content, generatedAt: new Date().toISOString() },
        { headers: { ...CORS, 'Cache-Control': 'public, max-age=1800' } }
      );
    }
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
