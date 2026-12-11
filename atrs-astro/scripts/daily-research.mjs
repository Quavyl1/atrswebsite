// scripts/daily-research.mjs
// Daily news-driven topic research for the ATRS drafting agent.
// Runs in GitHub Actions every morning (08:00 Nairobi) and can be run
// by hand:  node scripts/daily-research.mjs
//
// Pipeline (the n8n workflow, rebuilt in our own stack):
//   Google News RSS -> dedupe (within run + repo memory) -> weighted
//   scoring -> map each story to a service discipline -> build a topic
//   pitch (angle + evidence gaps) -> enrich the best pitches with keyword
//   research from scripts/lib/web-research.mjs -> publish:
//     public/daily-topics.json            (feed the Studio agent reads)
//     research-digests/seen-stories.json  (cross-day memory, committed)
//     research-digests/YYYY-MM-DD.md      (human-readable morning digest)
//
// If OPENAI_API_KEY is set (GitHub secret), an LLM planner pass (the same
// brief the n8n workflow used) refines angles and scores. Without it, the
// deterministic planner below runs: zero cost, always works.
// Stories are leads, not evidence. Nothing here writes article copy.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const FEED_FILE = path.join(ROOT, 'public/daily-topics.json');
const STATE_FILE = path.join(ROOT, 'research-digests/seen-stories.json');
const MAX_AGE_DAYS = 7;
const MAX_PITCHES = 8;

const RSS_QUERIES = [
  '(traffic engineering OR road safety OR transport planning OR road infrastructure) (Kenya OR Somalia OR "East Africa")',
  '(BRT OR "bus rapid transit" OR "public transport" OR mobility) Kenya',
  '(KeNHA OR KURA OR NTSA OR NaMATA OR "road safety audit" OR blackspot) Kenya',
];

const SERVICE_KEYWORDS = {
  'Traffic Impact Assessment': ['traffic impact', 'tia', 'development access', 'trip generation'],
  'Road Safety Engineering': ['road safety', 'crash', 'blackspot', 'safety audit', 'road traffic victims', 'fatalities'],
  'Transport and Mobility Planning': ['brt', 'bus rapid', 'public transport', 'mobility', 'transit', 'matatu'],
  'Transport Planning and Engineering': ['transport planning', 'highway', 'corridor', 'master plan', 'roads authority'],
  'Traffic Engineering and Operations': ['traffic', 'congestion', 'junction', 'traffic lights', 'traffic management'],
  'Sustainable and Low-Emission Transport': ['electric', 'emission', 'climate', 'sustainable transport', 'e-mobility'],
  'Awareness and Behaviour Change': ['awareness', 'campaign', 'behaviour', 'school safety', 'sensitization'],
  'Data, Analytics and Advisory': ['data', 'study finds', 'report shows', 'statistics', 'survey'],
};

const TERM_WEIGHTS = [
  ['road safety', 16], ['traffic impact', 14], ['blackspot', 14], ['safety audit', 14],
  ['brt', 12], ['bus rapid', 12], ['transport planning', 12], ['kenha', 15], ['kura', 15],
  ['ntsa', 15], ['namata', 15], ['crash', 10], ['mobility', 10], ['highway', 8],
  ['traffic', 8], ['congestion', 8], ['infrastructure', 7], ['electric bus', 10],
];

const AUTHORITY_SOURCES = [/\.go\.ke/i, /kenha|kura|ntsa|namata|ministry/i];
const MAJOR_MEDIA = [/nation\.africa|standardmedia|the-star|businessdaily|kbc|citizen|ntv|kenyans\.co\.ke/i];

function rssUrl(q) {
  return `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-KE&gl=KE&ceid=KE:en`;
}

function decodeEntities(str) {
  return (str || '')
    .replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)));
}

function cleanTitle(raw) {
  let t = decodeEntities(raw).normalize('NFKC').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/\s+-\s+[^-]{2,40}$/, ''); // trailing " - Publisher"
  const letters = t.replace(/[^A-Za-z]/g, '');
  if (letters && letters === letters.toUpperCase() && t.length > 12) {
    t = t.toLowerCase().replace(/(^\w|[.!?]\s*\w)/g, (c) => c.toUpperCase());
  }
  return t.slice(0, 180);
}

function parseRss(xml) {
  const items = [];
  const itemRe = /<item>([\s\S]*?)<\/item>/g;
  let m;
  while ((m = itemRe.exec(xml))) {
    const block = m[1];
    const get = (tag) => {
      const mm = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`));
      return mm ? decodeEntities(mm[1].replace(/<!\[CDATA\[|\]\]>/g, '')).trim() : '';
    };
    const sourceM = block.match(/<source[^>]*>([^<]*)<\/source>/);
    items.push({
      title: cleanTitle(get('title')),
      link: get('link'),
      pubDate: get('pubDate'),
      description: decodeEntities(get('description')).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600),
      source: sourceM ? decodeEntities(sourceM[1]).trim() : 'Google News',
    });
  }
  return items;
}

function classifyService(text) {
  const hay = text.toLowerCase();
  let best = 'Transport Planning and Engineering';
  let bestScore = 0;
  for (const [service, terms] of Object.entries(SERVICE_KEYWORDS)) {
    const score = terms.reduce((n, t) => n + (hay.includes(t) ? 2 : 0), 0);
    if (score > bestScore) { bestScore = score; best = service; }
  }
  return best;
}

function scoreStory(story) {
  const hay = `${story.title} ${story.description}`.toLowerCase();
  let relevance = 0;
  for (const [term, w] of TERM_WEIGHTS) if (hay.includes(term)) relevance += w;
  relevance = Math.min(45, relevance);
  let region = /kenya/i.test(hay) ? 20 : /somalia/i.test(hay) ? 15 : /(east africa|africa)/i.test(hay) ? 10 : 0;
  const sourceText = `${story.source} ${story.link} ${story.title}`;
  let authority = AUTHORITY_SOURCES.some((re) => re.test(sourceText)) ? 20 : MAJOR_MEDIA.some((re) => re.test(sourceText)) ? 10 : 0;
  let timeliness = 5;
  if (story.publishedAt) {
    const ageH = (Date.now() - new Date(story.publishedAt).getTime()) / 3600000;
    timeliness = ageH < 24 ? 15 : ageH < 72 ? 10 : 5;
  }
  const total = Math.min(100, relevance + region + authority + timeliness);
  return { total, breakdown: { relevance, region, authority, timeliness } };
}

function audienceFor(service) {
  if (service === 'Traffic Impact Assessment') return 'property developers and their consultants';
  if (service === 'Road Safety Engineering') return 'road authorities and development partners';
  if (service.includes('Mobility') || service.includes('Planning')) return 'county governments, transport authorities and development partners';
  return 'transport sector decision-makers';
}

function buildPitch(story, score) {
  const service = classifyService(`${story.title} ${story.description}`);
  const audience = audienceFor(service);
  return {
    id: crypto.createHash('sha1').update(story.link || story.title).digest('hex').slice(0, 12),
    topic: story.title,
    storyTitle: story.title,
    storyUrl: story.link,
    source: story.source,
    publishedAt: story.publishedAt || null,
    service,
    keyword: '',
    intent: 'Informational (reader wants to learn)',
    angle: `News peg: this story from ${story.source}. ATRS angle: explain, in plain language, what it means in practice for ${audience} — the standards and approval steps behind the headline, what decision-makers should do next, and evidence from a related delivered ATRS project. Fresh writing; do not copy the news article.`,
    evidenceGaps: [
      'Verify every fact against the primary source (authority statement, gazette notice or official report) before citing any figure.',
      'Find the underlying data or document the headline is based on; the RSS snippet is a lead, not evidence.',
      'Add ATRS first-party evidence from a related delivered project (the drafting agent matches this automatically).',
    ],
    score: score.total,
    scoreBreakdown: score.breakdown,
    status: 'new',
  };
}

async function llmPlanner(pitches) {
  const key = process.env.OPENAI_API_KEY;
  if (!key || !pitches.length) return pitches;
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.3,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'You are a rigorous research analyst and technical content strategist for ATRS Engineering, a consultancy in traffic engineering, road safety, transport planning and infrastructure across Kenya, Somalia and Africa. Use only the supplied story information. Do not invent facts, statistics, dates, quotes, regulations or URLs. Treat headlines as leads, not verified evidence. Return valid JSON only.' },
          { role: 'user', content: `Here are today's scored news pitches for ATRS blog topics:\n${JSON.stringify(pitches.map((p) => ({ topic: p.topic, source: p.source, service: p.service, score: p.score })), null, 1)}\n\nFor each pitch, return an improved one-line article angle and up to three specific evidence gaps. Return JSON: {"pitches":[{"topic":"...","angle":"...","evidenceGaps":["..."]}]} matching topics exactly.` },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}`);
    const data = await res.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
    const byTopic = new Map((parsed.pitches || []).map((x) => [x.topic, x]));
    return pitches.map((p) => {
      const hit = byTopic.get(p.topic);
      return hit ? { ...p, angle: hit.angle || p.angle, evidenceGaps: Array.isArray(hit.evidenceGaps) && hit.evidenceGaps.length ? hit.evidenceGaps : p.evidenceGaps, planner: 'openai' } : p;
    });
  } catch (err) {
    console.log(`LLM planner skipped: ${err.message}`);
    return pitches;
  }
}

async function main() {
  console.log('ATRS daily research starting...');
  // 1) Fetch all feeds
  const raw = [];
  for (const q of RSS_QUERIES) {
    try {
      const res = await fetch(rssUrl(q), { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ATRSResearch/1.0)' } });
      if (!res.ok) throw new Error(`RSS ${res.status}`);
      raw.push(...parseRss(await res.text()));
    } catch (err) {
      console.log(`Feed failed (${q.slice(0, 40)}...): ${err.message}`);
    }
  }
  console.log(`Fetched ${raw.length} raw stories`);

  // 2) Cross-day memory
  let seen = {};
  try { seen = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8')); } catch { seen = {}; }
  const cutoff = Date.now() - 45 * 86400000;
  for (const k of Object.keys(seen)) if (new Date(seen[k]).getTime() < cutoff) delete seen[k];

  // 3) Dedupe + age filter + score
  const inRun = new Set();
  const titleKeys = [];
  const fresh = [];
  const SOCIAL_SOURCES = /facebook|twitter|instagram|tiktok/i;
  for (const item of raw) {
    if (!item.title || !item.link) continue;
    if (item.title.length > 140) continue; // photo captions, not headlines
    if (SOCIAL_SOURCES.test(item.source)) continue;
    const key = item.link;
    if (inRun.has(key) || seen[key]) continue;
    // Near-duplicate wire copies of the same story from different outlets
    const words = new Set(item.title.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter((w) => w.length > 3));
    const isDup = titleKeys.some((prev) => {
      const inter = [...words].filter((w) => prev.has(w)).length;
      const union = new Set([...words, ...prev]).size || 1;
      return inter / union >= 0.6;
    });
    if (isDup) continue;
    titleKeys.push(words);
    inRun.add(key);
    const publishedAt = item.pubDate ? new Date(item.pubDate).toISOString() : null;
    if (publishedAt && Date.now() - new Date(publishedAt).getTime() > MAX_AGE_DAYS * 86400000) continue;
    const story = { ...item, publishedAt };
    fresh.push({ story, score: scoreStory(story) });
  }
  fresh.sort((a, b) => b.score.total - a.score.total);
  console.log(`${fresh.length} fresh stories after dedupe`);

  // 4) Pitches
  let pitches = fresh.slice(0, MAX_PITCHES).map(({ story, score }) => buildPitch(story, score));
  pitches = await llmPlanner(pitches);

  // 5) Keyword enrichment for the best pitches (existing research code)
  try {
    const { analyzeTopic } = await import('./lib/web-research.mjs');
    for (const pitch of pitches.slice(0, 4)) {
      try {
        const a = await analyzeTopic({ title: pitch.storyTitle, service: pitch.service });
        if (a.primaryKeyword) {
          // Reject region-skewed junk: the keyword must share language with
          // this pitch's discipline or its own headline.
          const kw = a.primaryKeyword.toLowerCase();
          const svcTerms = SERVICE_KEYWORDS[pitch.service] || [];
          const inTitle = pitch.storyTitle.toLowerCase();
          const connected = svcTerms.some((t) => kw.includes(t)) || kw.split(/\s+/).some((w) => w.length > 4 && inTitle.includes(w) && !['kenya'].includes(w));
          if (connected) pitch.keyword = a.primaryKeyword;
        }
        if (a.suggestedPubType) pitch.suggestedPubType = a.suggestedPubType;
      } catch { /* keyword stays blank; the Studio agent researches it at generate time */ }
    }
  } catch { /* enrichment optional */ }
  for (const pitch of pitches) {
    if (!pitch.keyword) {
      pitch.keyword = pitch.storyTitle.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter((w) => w.length > 3).slice(0, 5).join(' ');
    }
  }

  // 6) Mark stories as seen (pitched or not, everything fresh counts)
  for (const { story } of fresh) seen[story.link] = new Date().toISOString();

  // 7) Outputs
  const runDate = new Date().toISOString().slice(0, 10);
  const feed = {
    generatedAt: new Date().toISOString(),
    runDate,
    region: 'Kenya, Somalia and East Africa',
    storiesConsidered: fresh.length,
    pitches,
  };
  fs.mkdirSync(path.dirname(FEED_FILE), { recursive: true });
  fs.writeFileSync(FEED_FILE, JSON.stringify(feed, null, 2) + '\n');
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(seen, null, 1) + '\n');

  const digest = [
    `# ATRS Daily Research Digest — ${runDate}`,
    ``,
    `${fresh.length} fresh stories considered · ${pitches.length} topic pitches (also in the Studio agent's topic suggestions today)`,
    ``,
    ...pitches.flatMap((p, i) => [
      `## ${i + 1}. ${p.topic}`,
      `**Service:** ${p.service} · **Score:** ${p.score}/100 (relevance ${p.scoreBreakdown.relevance}, region ${p.scoreBreakdown.region}, authority ${p.scoreBreakdown.authority}, timeliness ${p.scoreBreakdown.timeliness})`,
      `**Story:** [${p.storyTitle}](${p.storyUrl}) — ${p.source}${p.publishedAt ? `, ${p.publishedAt.slice(0, 10)}` : ''}`,
      `**Suggested keyword:** ${p.keyword}`,
      `**Angle:** ${p.angle}`,
      `**Evidence gaps:**`,
      ...p.evidenceGaps.map((g) => `- ${g}`),
      ``,
    ]),
    pitches.length ? '' : 'No fresh stories passed the filters today.',
  ].join('\n');
  fs.writeFileSync(path.join(ROOT, `research-digests/${runDate}.md`), digest + '\n');

  console.log(`Pitches: ${pitches.length}`);
  pitches.forEach((p, i) => console.log(` ${i + 1}. [${p.score}] ${p.topic.slice(0, 90)}`));
  console.log(`Feed written: public/daily-topics.json`);
}

main().catch((err) => { console.error('Daily research failed:', err); process.exit(1); });
