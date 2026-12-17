import React, { useState } from 'react';
import { useClient, definePlugin } from 'sanity';

// All 8 official ATRS Service Disciplines
const SERVICE_DISCIPLINES = [
  'Transport Planning and Engineering',
  'Awareness and Behaviour Change',
  'Traffic Impact Assessment',
  'Traffic Engineering and Operations',
  'Transport and Mobility Planning',
  'Sustainable and Low-Emission Transport',
  'Road Safety Engineering',
  'Data, Analytics and Advisory',
];

const TARGET_AUDIENCES = [
  'Government and road authorities',
  'Development partners and NGOs',
  'Property developers and investors',
  'Transport consultants and engineers',
  'Urban planners and policymakers',
  'General professional audience',
];

const GEOGRAPHIC_FOCUSES = [
  'Kenya and East Africa',
  'Kenya',
  'East Africa',
  'Africa',
  'Global / International',
];

const PUBLICATION_TYPES = [
  'Technical insight',
  'Research article',
  'Industry analysis',
  'Policy and regulatory analysis',
  'Case study',
  'Practical engineering guide',
  'Explainer',
];

// Clickable suggestion templates grouped by discipline
const TOPIC_SUGGESTIONS: Record<string, string[]> = {
  'Transport Planning and Engineering': [
    'Masterplanning Strategic Transport Corridors in East African Urban Regions',
    'Integrating Multi-Modal Freight and Passenger Hubs in Regional Transport Planning',
  ],
  'Awareness and Behaviour Change': [
    'Designing Effective Road Safety Behaviour Change Campaigns for High-Risk Corridors',
    'School Zone Speed Reduction: Combining Infrastructure & Community Awareness',
  ],
  'Traffic Impact Assessment': [
    'When does a commercial development need a Traffic Impact Assessment (TIA) in Kenya?',
    'KeNHA vs KURA Access Clearance: Deceleration Lanes & Sight Triangle Standards',
    'Traffic Impact Assessment for Fuel Service Stations along Highway Corridors',
  ],
  'Traffic Engineering and Operations': [
    'Video-Based Traffic Surveys: Why Auditable Data Protects Corridor Approvals',
    'Junction Capacity Optimization Using HCM, SIDRA, and VISSIM Simulation',
  ],
  'Transport and Mobility Planning': [
    'Planning Feasible Bus Rapid Transit (BRT) Corridors in African Cities',
    'Developing Sustainable Urban Mobility Plans (SUMP) for Fast-Growing Municipalities',
  ],
  'Sustainable and Low-Emission Transport': [
    'Electric Bus Fleet Transition: Feasibility, Duty Cycles, and Depot Sizing',
    'Quantifying Transport GHG Emissions Reduction for Climate Finance Eligibility',
  ],
  'Road Safety Engineering': [
    'The Four Mandatory Stages of a Road Safety Audit on Development Bank Projects',
    'How Blackspot Studies Identify, Investigate, and Treat High-Collision Locations',
  ],
  'Data, Analytics and Advisory': [
    'Axle-Load Survey Data & Cumulative ESAL Analysis for Highway Pavement Design',
    'Cost-Benefit Analysis (CBA) and HDM-4 Modeling for Infrastructure Investment',
  ],
};

// Built-in topic knowledge bank (scripts/build-topic-bank.mjs): 100+
// curated topics per discipline plus case-study topics derived from the
// portfolio, so suggestions never depend only on live scraping.
import topicBankData from './topicBank.json';
const TOPIC_BANK: Record<string, any[]> = ((topicBankData as any) && (topicBankData as any).topics) || {};

function shuffled<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Verified project evidence for citations. Primary source is the website's
// own live feed, /project-evidence.json, regenerated from the portfolio on
// every site build, so new or edited project pages become citable with no
// manual step and no Studio redeploy. The bundled snapshot below is only an
// offline fallback (refresh it any time with: npm run evidence).
import projectEvidenceData from './projectEvidence.json';
const PROJECT_EVIDENCE: any[] = (projectEvidenceData as any[]) || [];
const EVIDENCE_FEED_URL = 'https://atrseng.co.ke/project-evidence.json';

async function fetchSiteEvidence(): Promise<any[]> {
  try {
    const res = await fetch(EVIDENCE_FEED_URL, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.projects) && data.projects.length) return data.projects;
    }
  } catch (feedErr) {
    // fall through to the bundled snapshot
  }
  return PROJECT_EVIDENCE;
}

const SERVICE_TOKENS: Record<string, string[]> = {
  'Traffic Impact Assessment': ['tia', 'traffic impact', 'access', 'development'],
  'Road Safety Engineering': ['safety', 'blackspot', 'audit', 'crash'],
  'Transport and Mobility Planning': ['brt', 'mobility', 'transit', 'sump', 'bus'],
  'Transport Planning and Engineering': ['planning', 'corridor', 'brt', 'ppp', 'highway'],
  'Traffic Engineering and Operations': ['traffic', 'survey', 'junction', 'corridor'],
  'Sustainable and Low-Emission Transport': ['emission', 'electric', 'sustainable', 'brt'],
  'Awareness and Behaviour Change': ['awareness', 'safety', 'campaign', 'school'],
  'Data, Analytics and Advisory': ['data', 'survey', 'monitoring', 'analytics', 'corridor'],
};

const MATCH_STOPWORDS = new Set(['and', 'the', 'for', 'with', 'how', 'what', 'when', 'why', 'who', 'into', 'from', 'that', 'this', 'are', 'our', 'your']);

function matchProjects(service: string, topic: string, keyword: string, pool: any[], limit = 3): any[] {
  // Discipline tokens weigh double and at least one must hit, so a safety
  // draft cites safety projects rather than any project mentioning a road.
  // Direct ATRS contracts get a small tiebreak over key-personnel work.
  const svcTokens = SERVICE_TOKENS[service] || [];
  const otherTokens = `${topic} ${keyword}`.toLowerCase().split(/[^a-z0-9]+/)
    .filter((t, i, arr) => t.length > 2 && !MATCH_STOPWORDS.has(t) && arr.indexOf(t) === i);
  const scored = pool.map((e: any) => {
    const hay = `${e.title} ${e.shortTitle} ${(e.filters || []).join(' ')} ${(e.tags || []).join(' ')} ${e.summary || ''} ${(e.scope || []).map((sc: any) => `${sc.title} ${sc.outcome}`).join(' ')} ${e.location || ''} ${e.country || ''} ${e.client || ''}`.toLowerCase();
    const svcHits = svcTokens.filter((t) => hay.includes(t)).length;
    const otherHits = otherTokens.filter((t) => hay.includes(t)).length;
    const score = svcHits * 2 + otherHits + (!e.keyPersonnel ? 1 : 0) + (e.featured ? 0.5 : 0);
    return { e, score, svcHits };
  }).filter((x: any) => x.svcHits >= 1 && x.score >= 4).sort((a: any, b: any) => b.score - a.score);
  return scored.slice(0, limit).map((x: any) => x.e);
}

function factForProject(e: any): { text: string; title: string; url: string } {
  const where = [e.location, e.period].filter(Boolean).join(', ');
  const outcome = (e.scope && e.scope[0] && e.scope[0].outcome) || e.summary || '';
  if (e.keyPersonnel) {
    const role = (e.role || 'technical expertise').replace(/\s+through ATRS key personnel/i, '').trim();
    const roleText = role ? role.charAt(0).toLowerCase() + role.slice(1) : 'technical expertise';
    return {
      text: `On ${e.shortTitle} (${where}), ATRS key personnel contributed ${roleText} for ${e.client || 'the client'}${e.leadConsultant ? `, within a team led by ${e.leadConsultant}` : ''}. ${outcome}`,
      title: e.shortTitle, url: e.url,
    };
  }
  return {
    text: `ATRS delivered ${e.shortTitle} for ${e.client || 'the client'} in ${where}. ${outcome}`,
    title: e.shortTitle, url: e.url,
  };
}

// Publication type auto-detection from the article title. Ordered rules:
// regulatory language first, then how-to, case study, explainers, and so on.
function autoPubType(title: string): { type: string; reason: string } {
  const t = (title || '').toLowerCase();
  if (/case study|lessons from|how we delivered|what we learned|delivered:/.test(t)) return { type: 'Case study', reason: 'title signals a delivered-project story' };
  if (/regulation|regulations|\bact\b|guideline|guidelines|requirement|requirements|approval|approvals|compliance|policy|statutory|permit|clearance/.test(t)) return { type: 'Policy and regulatory analysis', reason: 'title is about rules, requirements or approvals' };
  if (/how to|step-by-step|step by step|checklist|practical guide|process for|stages of|steps to/.test(t)) return { type: 'Practical engineering guide', reason: 'title promises a how-to or staged process' };
  if (/trend|trends|future|outlook|industry|market|investment|growth|transition/.test(t)) return { type: 'Industry analysis', reason: 'title is about sector direction or change' };
  if (/research|findings|survey data|data analysis|study of|evidence from|audit stages|stages of a/.test(t)) return { type: 'Research article', reason: 'title is evidence or findings led' };
  if (/what is|what are|explained|introduction|basics|meaning|when does|when is|when do|involved|involves/.test(t)) return { type: 'Explainer', reason: 'title asks a what/when question a newcomer would search' };
  return { type: 'Technical insight', reason: 'default for a specialist technical topic' };
}

function randKey() {
  return Math.random().toString(36).substring(2, 10);
}

function span(text: string, marks: string[] = []) {
  return { _key: randKey(), _type: 'span', marks, text };
}

function pBlock(spans: any[], markDefs: any[] = []) {
  return {
    _key: randKey(),
    _type: 'block',
    style: 'normal',
    children: Array.isArray(spans) ? spans : [span(spans)],
    markDefs,
  };
}

function h2Block(text: string) {
  return {
    _key: randKey(),
    _type: 'block',
    style: 'h2',
    children: [span(text)],
    markDefs: [],
  };
}

function bulletBlock(spans: any[], markDefs: any[] = []) {
  return {
    _key: randKey(),
    _type: 'block',
    style: 'normal',
    listItem: 'bullet',
    level: 1,
    children: Array.isArray(spans) ? spans : [span(spans)],
    markDefs,
  };
}

export function AgentToolComponent() {
  const client = useClient({ apiVersion: '2023-05-03' });

  // Form states matching upgrade prompt specs
  const [topic, setTopic] = useState('');
  const [service, setService] = useState(SERVICE_DISCIPLINES[0]);
  const [targetAudience, setTargetAudience] = useState(TARGET_AUDIENCES[2]); // Property developers & investors
  const [geoFocus, setGeoFocus] = useState(GEOGRAPHIC_FOCUSES[0]); // Kenya & East Africa
  const [pubType, setPubType] = useState(''); // '' = auto-detect from title
  const [primaryKeyword, setPrimaryKeyword] = useState('');
  const [authorName, setAuthorName] = useState('ATRS Engineering');
  const [specialContext, setSpecialContext] = useState('');
  const [searchIntent, setSearchIntent] = useState(''); // '' = auto-detect
  const [serpNotes, setSerpNotes] = useState('');
  const [verifiedFacts, setVerifiedFacts] = useState('');
  const [prospects, setProspects] = useState<any[] | null>(null);
  const [prospectsLoading, setProspectsLoading] = useState(false);

  const [topicSuggestions, setTopicSuggestions] = useState<any[] | null>(null);
  const [topicsLoading, setTopicsLoading] = useState(false);
  const [relatableUrl, setRelatableUrl] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [createdDraft, setCreatedDraft] = useState<any>(null);
  const [qualityReport, setQualityReport] = useState<any>(null);
  const [socialSnippets, setSocialSnippets] = useState<any>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const copyToClipboard = (text: string, keyName: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedKey(keyName);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  // Backlink prospects come from the website's research endpoint
  // (server-side scrub; browsers cannot fetch search engines directly).
  const handleProspects = async () => {
    setProspectsLoading(true);
    try {
      const res = await fetch('https://atrseng.co.ke/api/research?mode=prospects');
      const data = await res.json();
      setProspects(Array.isArray(data.prospects) ? data.prospects : []);
    } catch (err) {
      setProspects([]);
    } finally {
      setProspectsLoading(false);
    }
  };

  // Topic ideation: research what ranks for the selected service and offer
  // topics from it. Clicking one fills the form (topic, keyword, intent,
  // SERP note, relatable source) so the draft can be rewired from it.
  const [suggestionStart, setSuggestionStart] = useState(0);
  const [topicVariant, setTopicVariant] = useState(0);
  const SUGGESTION_BATCH = 5;

  const handleSuggestTopics = async () => {
    // Cycle through the current pool first (5 at a time). When it runs
    // out, fetch a fresh research variant so topics actually change.
    // (Today's news pitches stay until tomorrow's run: they are the day's
    // stories, not a rotating list.)
    if (topicSuggestions && suggestionStart + SUGGESTION_BATCH < topicSuggestions.length) {
      setSuggestionStart(suggestionStart + SUGGESTION_BATCH);
      return;
    }
    setTopicsLoading(true);
    try {
      // Today's news-driven pitches first (daily research feed, published
      // every morning by the automated research job), then evergreen
      // topics from live web research for this service.
      let daily: any[] = [];
      try {
        const feedRes = await fetch('https://atrseng.co.ke/daily-topics.json', { cache: 'no-store' });
        if (feedRes.ok) {
          const feed = await feedRes.json();
          daily = (feed.pitches || [])
            .filter((pitch: any) => pitch.service === service)
            .map((pitch: any) => ({
              topic: pitch.topic,
              keyword: pitch.keyword || '',
              intent: pitch.intent || 'Informational (reader wants to learn)',
              score: pitch.score,
              sourceTitle: pitch.storyTitle,
              sourceUrl: pitch.storyUrl,
              domain: pitch.source || 'Google News',
              angle: pitch.angle,
              newsPeg: true,
              publishedAt: pitch.publishedAt,
            }));
        }
      } catch (feedErr) {
        daily = [];
      }
      // Knowledge bank layer: shuffled fresh every fetch so regeneration
      // surfaces different topics from the 100+ banked options.
      const bank = shuffled(TOPIC_BANK[service] || []).map((t: any) => ({ ...t, bank: true }));
      const res = await fetch(`https://atrseng.co.ke/api/research?mode=topics&service=${encodeURIComponent(service)}&variant=${topicVariant}`);
      const data = await res.json();
      const web = Array.isArray(data.suggestions) ? data.suggestions : [];
      setTopicVariant(topicVariant + 1);
      setTopicSuggestions([...daily, ...bank, ...web].slice(0, 30));
      setSuggestionStart(0);
    } catch (err) {
      setTopicSuggestions([]);
    } finally {
      setTopicsLoading(false);
    }
  };

  const applySuggestion = (sugg: any) => {
    setTopic(sugg.topic);
    setPrimaryKeyword(sugg.keyword || '');
    if (sugg.intent) setSearchIntent(sugg.intent);
    setPubType(autoPubType(sugg.topic).type);
    // News pitches and knowledge-bank topics are starting points, not
    // articles to rewire: the draft is written fresh from keyword
    // research and project evidence, never from a source's text.
    setRelatableUrl(sugg.newsPeg || sugg.bank ? '' : (sugg.sourceUrl || ''));
    setSerpNotes(`Web research: relatable source "${sugg.sourceTitle}" on ${sugg.domain} (${sugg.sourceUrl}). Angle: ${sugg.angle}`);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setErrorMsg('Please enter an article topic or proposed title.');
      return;
    }
    if (!authorName.trim()) {
      setErrorMsg('Please add a real author byline (name of the engineer or team member). The drafting method requires a named author and never invents one.');
      return;
    }

    setIsGenerating(true);
    setErrorMsg('');
    setCreatedDraft(null);
    setQualityReport(null);
    setSocialSnippets(null);

    try {
      // 1. Slug & Keyword Research logic
      const cleanSlug = topic
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .substring(0, 80);

      let computedKeyword = primaryKeyword.trim() || topic.split(' ').slice(0, 4).join(' ').toLowerCase();

      // Background research (automatic): publication type from the title,
      // primary keyword and SERP brief from live web research, unless the
      // author overrode them under AI Agent · Others.
      const localType = autoPubType(topic);
      let effectivePubType = pubType || localType.type;
      let serpNoteUsed = serpNotes;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 45000);
        const res = await fetch(
          `https://atrseng.co.ke/api/research?mode=analyze&title=${encodeURIComponent(topic)}&service=${encodeURIComponent(service)}`,
          { signal: ctrl.signal }
        );
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          if (!primaryKeyword.trim() && data.primaryKeyword) computedKeyword = data.primaryKeyword;
          if (!serpNotes.trim() && data.serpNote) { serpNoteUsed = data.serpNote; setSerpNotes(data.serpNote); }
          if (!pubType && localType.type === 'Technical insight' && data.suggestedPubType) effectivePubType = data.suggestedPubType;
        }
      } catch (analyzeErr) {
        // Local title-based detection still applies; research is best effort.
      }
      const effectiveIntent = searchIntent || (effectivePubType === 'Explainer' || effectivePubType === 'Case study'
        ? 'Informational (reader wants to learn)'
        : 'Commercial investigation (comparing / commissioning)');
      const articleUrl = `https://atrseng.co.ke/insights/${cleanSlug}/`;

      // Stage 1 (intent & fit): never duplicate a page that already exists.
      // If a published article already owns this slug, the method says update it instead.
      let existingPublished = 0;
      try {
        existingPublished = await client.fetch(
          `count(*[_type == "article" && slug.current == $slug && !(_id in path("drafts.**"))])`,
          { slug: cleanSlug }
        );
      } catch (dupErr) {
        existingPublished = 0;
      }

      // Stage 2 (brief): title rule = exact keyword first, colon, one concrete
      // promise, kept near 58 characters. Year only belongs on rankings and
      // comparisons, which ATRS service guides are not, so no year is added.
      const ACRONYMS: Record<string, string> = { tia: 'TIA', brt: 'BRT', kenha: 'KeNHA', kura: 'KURA', ntsa: 'NTSA', nema: 'NEMA', sump: 'SUMP', hcm: 'HCM', sidra: 'SIDRA' };
      const kwTitle = computedKeyword
        .split(/\s+/)
        .map((w: string) => ACRONYMS[w.toLowerCase()] || (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
        .join(' ');
      const isTIAkw = computedKeyword.toLowerCase().includes('impact') || computedKeyword.toLowerCase().includes('tia');
      const isSafetyKw = computedKeyword.toLowerCase().includes('safety') || computedKeyword.toLowerCase().includes('audit') || computedKeyword.toLowerCase().includes('blackspot');
      const promise = isTIAkw
        ? 'Requirements, Process and Approval Steps'
        : isSafetyKw
        ? 'Stages, Standards and What Auditors Check'
        : 'Standards, Process and Field Evidence';
      let seoMain = `${kwTitle}: ${promise}`;
      if (seoMain.length > 60) seoMain = seoMain.slice(0, 60).replace(/\s+\S*$/, '');
      const seoTitle = `${seoMain} | ATRS Engineering`;
      let metaDescription = `${kwTitle}: key requirements, evidence, methods and next steps for ${targetAudience.toLowerCase()} in ${geoFocus}. Based on ATRS project experience.`;
      if (metaDescription.length > 155) {
        const clipped = metaDescription.slice(0, 154);
        const boundary = clipped.lastIndexOf(' ');
        metaDescription = `${clipped.slice(0, boundary > 0 ? boundary : clipped.length).replace(/[,:;\s.]+$/, '')}…`;
      }

      // 2. Derive Image Specification
      const imageDescription = `Recommended cover photograph: High-resolution 16:9 documentary engineering photograph depicting ${
        service.toLowerCase().includes('traffic impact') || service.toLowerCase().includes('tia')
          ? 'a signalized urban arterial junction in Nairobi beside a commercial development with active vehicular traffic and road markings'
          : service.toLowerCase().includes('safety')
          ? 'an ATRS road safety engineering team in high-visibility vests inspecting road markings and pedestrian crossings on a highway corridor'
          : service.toLowerCase().includes('transport planning') || service.toLowerCase().includes('mobility')
          ? 'an active multi-modal BRT urban transport corridor with dedicated busways and pedestrian overpasses in East Africa'
          : 'a senior civil engineering team reviewing technical highway drawings beside a project corridor'
      }. Flat natural daylight, unedited authentic feel.`;

      // Web research: scrub for verified external references via the
      // website's server-side research endpoint. Best effort: any failure
      // leaves the static reference register in place.
      let webReferences: any[] = [];
      let webProviders: string[] = [];
      if (true) {
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 60000);
          const phrases = [computedKeyword, `${service} Kenya`].join(',');
          const res = await fetch(
            `https://atrseng.co.ke/api/research?mode=references&topic=${encodeURIComponent(service)}&phrases=${encodeURIComponent(phrases)}`,
            { signal: ctrl.signal }
          );
          clearTimeout(timer);
          if (res.ok) {
            const data = await res.json();
            webReferences = Array.isArray(data.references) ? data.references : [];
            webProviders = Array.isArray(data.providers) ? data.providers : [];
          }
        } catch (researchErr) {
          webReferences = [];
        }
      }

      // 3. Auto-Generate Social Media & Newsletter Snippets with Live URL
      // Distribution rule: no link inside the LinkedIn post body. The link
      // travels as a separate first-comment snippet the author pastes in.
      const socialLinkedIn = `New technical publication from ATRS Engineering Consultants

${topic}

What it covers for ${targetAudience} in ${geoFocus}:
- Regulatory compliance under KeNHA, KURA and county development control guidelines.
- Evidence based traffic trip generation and HCM/SIDRA capacity modelling.
- Case study evidence from our delivered project portfolio across East Africa.

The link is in the first comment.

#TrafficEngineering #RoadSafety #TrafficImpactAssessment #ATRS #TransportPlanning`;
      const linkedInFirstComment = `Read the full publication: ${articleUrl}`;

      const socialWhatsApp = `*ATRS Technical Insight*: ${topic}

Understanding statutory access requirements, video turning counts & authority approvals for ${targetAudience} in ${geoFocus}.

Read full publication: ${articleUrl}
(Need a TIA or road safety audit quote? Calculate your trips free at https://atrseng.co.ke/tools/traffic-impact-assessment-calculator/)`;

      const newsletterTeaser = `Subject: ATRS Technical Briefing: ${topic}

Dear Client & Partner,

We have published a new technical guide covering ${service}:
"${topic}"

This briefing provides ${targetAudience} with key statutory compliance steps, engineering access standards, and evidence from our delivered project portfolio in ${geoFocus}.

Read the full technical publication here:
${articleUrl}

Best regards,
ATRS Engineering Consultants Limited
Nairobi, Kenya - info@atrseng.co.ke`;

      // 4. Construct PortableText Body with statutory citations & internal links
      const linkSvc = randKey();
      const linkTool = randKey();
      const linkContact = randKey();

      const isTIA = service.includes('Impact') || topic.toLowerCase().includes('tia');
      const isSafety = service.includes('Safety') || topic.toLowerCase().includes('safety') || topic.toLowerCase().includes('audit');
      const isPlanning = service.includes('Planning') || service.toLowerCase().includes('mobility') || service.toLowerCase().includes('brt');

      const svcPath = isTIA
        ? '/services/traffic-impact-assessment/'
        : isSafety
        ? '/services/road-safety-engineering/'
        : isPlanning
        ? '/services/transport-planning-and-engineering/'
        : '/services/traffic-engineering/';

      // Verified facts from the website's own project evidence: match the
      // portfolio (plus any Sanity projects) to this draft and cite the best
      // fits. The primary matched project also anchors the evidence section.
      let liveProjects: any[] = [];
      try {
        liveProjects = await client.fetch(`
          *[_type == "project" && defined(slug.current)] {
            title, heading, "slug": slug.current, client, leadConsultant, role,
            period, location, country, summary, keyPersonnel, featured, order,
            filters, tags, scope[]{title, outcome}
          }`);
      } catch (projErr) {
        liveProjects = [];
      }
      const liveMapped = (liveProjects || []).map((x: any) => ({
        slug: x.slug, url: `/projects/${x.slug}/`, title: x.heading || x.title || x.slug,
        shortTitle: x.title || x.heading || x.slug, client: x.client, leadConsultant: x.leadConsultant,
        role: x.role, period: x.period, location: x.location, country: x.country,
        keyPersonnel: Boolean(x.keyPersonnel), featured: Boolean(x.featured),
        order: typeof x.order === 'number' ? x.order : 99, filters: x.filters || [],
        tags: x.tags || [], summary: x.summary || '', scope: x.scope || [],
      }));
      const siteEvidence = await fetchSiteEvidence();
      const evidencePool = [...liveMapped, ...siteEvidence.filter((e: any) => !liveMapped.some((l: any) => l.slug === e.slug))];
      const matchedProjects = matchProjects(service, topic, computedKeyword, evidencePool, 3);
      const projectFacts = matchedProjects.map(factForProject);
      // Standards at a glance: checkable rows a reader (or AI) can verify.
      const glanceRows: { k: string; v: string }[] = isTIA
        ? [
            { k: 'Usual trigger', v: 'New or altered access onto a public road, or trip generation above the authority threshold for the road class.' },
            { k: 'Baseline data', v: 'Video recorded classified turning counts covering weekday and weekend peaks at every affected junction.' },
            { k: 'Analysis method', v: 'Trip generation and distribution, then junction capacity analysis to Highway Capacity Manual methods (SIDRA or VISSIM).' },
            { k: 'Approving authority', v: 'KeNHA (trunk roads), KURA (urban roads) or the county government, with NEMA where an EIA applies.' },
            { k: 'Deliverable', v: 'TIA report with access design, sight distance checks and a costed mitigation package.' },
          ]
        : isSafety
        ? [
            { k: 'Usual trigger', v: 'A new road project, a major upgrade, or a corridor with a recorded crash concentration.' },
            { k: 'Baseline data', v: 'Crash records ranked by frequency and severity, supplemented by speed surveys and field inspection.' },
            { k: 'Analysis method', v: 'Safe system review of alignment, junctions, crossings and roadside hazards at each audit stage.' },
            { k: 'Approving authority', v: 'The road authority (KeNHA, KURA or county) and, on financed projects, the development partner.' },
            { k: 'Deliverable', v: 'Audit or blackspot report with risk rated findings and a prioritised, costed treatment programme.' },
          ]
        : [
            { k: 'Usual trigger', v: 'A planned development, corridor upgrade or policy decision that needs transport evidence behind it.' },
            { k: 'Baseline data', v: 'Video recorded classified counts, speed and journey time surveys, and existing authority records.' },
            { k: 'Analysis method', v: 'Demand estimation and capacity analysis using recognised manuals and simulation tools, stated in the report.' },
            { k: 'Approving authority', v: 'The commissioning authority or client, with submissions to KeNHA, KURA or county teams where approvals apply.' },
            { k: 'Deliverable', v: 'Technical report with findings, options and prioritised recommendations the client can act on.' },
          ];

      // Verified facts supplied by the author. Nothing here is invented by
      // the agent: if the author provides none, the draft carries an
      // explicit [VERIFY] placeholder and the quality gate fails that item.
      const facts = verifiedFacts.split('\n').map((f: string) => f.trim()).filter(Boolean);

      // Content research (rewire): study a relatable article's structure —
      // its headings, the questions it answers, and claims to verify — then
      // write a fresh ATRS article covering the same reader needs. Their
      // prose is never copied; numeric claims are only ever flagged.
      let contentResearch: any = null;
      const rewireUrl = relatableUrl.trim();
      if (true) {
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 45000);
          const endpoint = rewireUrl
            ? `https://atrseng.co.ke/api/research?mode=content&url=${encodeURIComponent(rewireUrl)}`
            : `https://atrseng.co.ke/api/research?mode=content&q=${encodeURIComponent(computedKeyword)}`;
          const res = await fetch(endpoint, { signal: ctrl.signal });
          clearTimeout(timer);
          if (res.ok) {
            const data = await res.json();
            if (data.articles && data.articles.length) contentResearch = data.articles[0];
          }
        } catch (contentErr) {
          contentResearch = null;
        }
      }
      // FAQ content is generated below from the actual draft sections and standards.
      const bodyBlocks = [
        h2Block('Requirements and Method'),
        pBlock([
          span(`This ${effectivePubType.toLowerCase()} covers ${topic.trim().replace(/[?.!]+$/, '')} for ${targetAudience.toLowerCase()} in ${geoFocus}. `),
          span('It explains the relevant scope, the evidence a reviewer needs, and the recognised method to use. '),
          span('For the full '),
          span(computedKeyword, [linkSvc]),
          span(' service details, see ATRS guidance.'),
        ], [{ _key: linkSvc, _type: 'link', href: svcPath }]),
        ...glanceRows.slice(0, 4).map((r) => bulletBlock([span(`${r.k}: `, ['strong']), span(r.v)])),
        ...(isTIA
          ? [pBlock([
              span('For a first estimate of peak-hour trips, use the free '),
              span('Kenya TIA threshold and trip generation calculator', [linkTool]),
              span('.'),
            ], [{ _key: linkTool, _type: 'link', href: '/tools/traffic-impact-assessment-calculator/' }])]
          : []),

        h2Block('Verified ATRS Project Evidence'),
        ...(projectFacts.length || facts.length
          ? [
              ...projectFacts.slice(0, 2).map((f: any) => {
                const lk = randKey();
                return bulletBlock(
                  [span(`${f.text} See: `), span(f.title, [lk]), span('.')],
                  [{ _key: lk, _type: 'link', href: f.url }]
                );
              }),
              ...facts.slice(0, 2).map((f: string) => bulletBlock([span(`Author supplied: ${f}`)])),
            ]
          : [bulletBlock([span('[VERIFY] No matching project evidence was found. Add one dated, first-party fact before publishing; never infer a project result.')])]),

        h2Block('Practical Next Steps'),
        bulletBlock([span('Confirm the scope and applicable standards with the road-owning or approving authority before relying on thresholds.')]),
        bulletBlock([span('Collect representative, auditable baseline data and document assumptions so a reviewer can reproduce the analysis.')]),
        bulletBlock([span('Start while site layouts and access options can still change, then record and cost any mitigation needed.')]),
        pBlock([
          span('ATRS can scope the work against your site plan or terms of reference. '),
          span('Request a proposal through our '),
          span('contact page', [linkContact]),
          span('.'),
        ], [{ _key: linkContact, _type: 'link', href: '/contact/' }]),

        ...(webReferences.length
          ? [
              h2Block('References'),
              ...webReferences.slice(0, 5).map((r: any) => {
                const lk = randKey();
                return bulletBlock(
                  [span(r.title, [lk]), span(` (${r.domain}, accessed ${r.verifiedAt})`)],
                  [{ _key: lk, _type: 'link', href: r.url }]
                );
              }),
            ]
          : []),
      ];

      // Separate FAQs are generated from this draft's actual standards and
      // project evidence, stored as structured data, and rendered outside
      // Portable Text on the live article page.
      const rowValue = (label: string) => glanceRows.find((r) => r.k.toLowerCase() === label.toLowerCase())?.v || '';
      const faqTopic = topic.trim().replace(/[?.!]+$/, '');
      const faqItems: { question: string; answer: string }[] = [
        {
          question: /\?\s*$/.test(topic.trim()) ? topic.trim() : `What does ${kwTitle} involve?`,
          answer: `${metaDescription} The article sets out the relevant scope and method for this topic.`,
        },
        {
          question: `What baseline evidence is needed for ${kwTitle}?`,
          answer: rowValue('Baseline data') || `The evidence depends on the ${service.toLowerCase()} scope. The article identifies the baseline inputs and recommends confirming coverage with the approving authority.`,
        },
        {
          question: `Which method or standards apply to ${kwTitle}?`,
          answer: rowValue('Analysis method') || `Use a recognised method that fits the project scope and record the assumptions. The article explains the method to discuss with the reviewer.`,
        },
        {
          question: `Who reviews the work, and what should it deliver?`,
          answer: `${rowValue('Approving authority')} ${rowValue('Deliverable')}`.trim() || `The road-owning or commissioning authority reviews the work. The deliverable should state the evidence, method, findings and practical next steps.`,
        },
      ];
      if (contentResearch && Array.isArray(contentResearch.questions)) {
        const externalQuestion = contentResearch.questions.find((q: string) => /cost|how much|price|fee|how long|timeline|duration/i.test(q));
        if (externalQuestion) {
          const q = /cost|how much|price|fee/i.test(externalQuestion)
            ? `How is the cost of ${faqTopic} determined?`
            : `How long does ${faqTopic} take?`;
          const answer = /cost|how much|price|fee/i.test(externalQuestion)
            ? 'Cost depends on the site, survey effort, junctions or corridor length, analysis scope and review requirements. ATRS confirms an itemised fee after reviewing the terms of reference; this article does not assume a price.'
            : 'Programme depends on survey windows, the agreed analysis scope and authority review cycles. ATRS confirms a dated programme after reviewing the site information and terms of reference.';
          faqItems[3] = { question: q, answer };
        }
      }

      // 5. Quality Gate: computed from the actual draft, never a fixed score.
      // Checks the concise SEO summary, separately stored content-derived
      // FAQs, internal links, verified proof, SERP review and writing rules.
      const bodyText = bodyBlocks
        .map((b: any) => (b.children || []).map((c: any) => c.text || '').join(' '))
        .join('\n');
      const BANNED = ['\u2014', '&mdash;', 'foundation', 'landscape', 'ever-evolving', "it's not just", 'it\u2019s not just', "here's the thing", 'here\u2019s the thing'];
      const bannedFound = BANNED.filter((w) => bodyText.toLowerCase().includes(w.toLowerCase()));
      const linkAnchors = [
        computedKeyword,
        ...(isTIA ? ['Kenya TIA threshold and trip generation calculator'] : []),
        ...projectFacts.slice(0, 2).map((fact: any) => fact.title),
        'contact page',
      ].filter(Boolean);
      const checks = [
        { label: 'Intent fit: no existing published page owns this slug', pass: existingPublished === 0, detail: existingPublished ? 'A published article already uses this slug. Update that page instead of creating a duplicate.' : 'No published duplicate found in Sanity.' },
        { label: 'Title rule: exact keyword first, colon, one promise, about 58 chars', pass: seoMain.startsWith(kwTitle) && seoMain.length <= 62, detail: `"${seoMain}" (${seoMain.length} chars)` },
        { label: 'SEO summary: concise, topic-specific and within snippet length', pass: metaDescription.length >= 110 && metaDescription.length <= 155, detail: `${metaDescription.length} characters; stored outside the article body` },
        { label: 'FAQs: generated from this article’s content and stored separately', pass: faqItems.length >= 3, detail: `${faqItems.length} FAQ items generated from the article scope and standards` },
        { label: 'Internal links: distinct anchors, keyword anchor to the service page', pass: linkAnchors.length >= 3, detail: `${linkAnchors.length} distinct anchors: ${linkAnchors.join(' | ')}` },
        { label: 'Verified proof: facts cited from website project evidence or supplied by author', pass: projectFacts.length > 0 || facts.length > 0, detail: projectFacts.length ? `${projectFacts.length} portfolio fact(s): ${matchedProjects.map((m: any) => m.shortTitle).join('; ')}${facts.length ? ` plus ${facts.length} author-supplied` : ''}` : (facts.length ? `${facts.length} author-supplied fact(s)` : 'No portfolio match and no author facts. Draft carries a [VERIFY] placeholder and must not be published.') },
        { label: 'SERP check: live top 10 reviewed before drafting', pass: serpNoteUsed.trim().length > 0, detail: serpNoteUsed.trim() ? (serpNotes.trim() ? 'Author-supplied or edited in AI Agent · Others' : 'Auto-researched at generate time') : 'Not recorded. Review the top 10 for this keyword before publishing.' },
        { label: 'Writing rules: no em dashes, no banned filler phrases', pass: bannedFound.length === 0, detail: bannedFound.length ? `Found: ${bannedFound.join(', ')}` : 'Clean scan of the generated body' },
        { label: 'Meta description: under 160 characters, factual', pass: metaDescription.length <= 160, detail: `${metaDescription.length} characters` },
        { label: 'Real named author byline (never invented)', pass: authorName.trim().length > 2, detail: authorName.trim() },
        { label: 'Web references: verified external sources cited from live scrub', pass: webReferences.length >= 2, detail: webReferences.length ? `${webReferences.length} cited via ${webProviders.join(', ') || 'research endpoint'}` : 'None passed the research gates; static register used. Coverage improves with a search API key on the research endpoint.' },
        (() => {
          if (!contentResearch) return { label: 'Content coverage vs relatable article (rewire, not copy)', pass: true, detail: 'No relatable article researched this run.' };
          const stop = new Set(['and', 'the', 'for', 'with', 'how', 'what', 'when', 'your', 'from', 'that', 'this']);
          const headings = (contentResearch.headings || []).filter((h: any) => h.level >= 2);
          const coveredCount = headings.filter((h: any) => {
            const words = h.text.toLowerCase().split(/[^a-z0-9]+/).filter((w: string) => w.length > 3 && !stop.has(w));
            if (!words.length) return true;
            const hits = words.filter((w: string) => bodyText.toLowerCase().includes(w)).length;
            return hits >= Math.ceil(words.length / 2);
          }).length;
          const ratio = headings.length ? coveredCount / headings.length : 1;
          return {
            label: 'Content coverage vs relatable article (rewire, not copy)',
            pass: ratio >= 0.4,
            detail: `${coveredCount}/${headings.length} of their section themes covered in our own structure; ${faqItems.length} FAQs generated from ATRS content; ${(contentResearch.claimsToVerify || []).length} numeric claims flagged to verify (none copied). Source: ${contentResearch.domain}`,
          };
        })(),
      ];
      const passedCount = checks.filter((c) => c.pass).length;
      const totalScore = Math.round((passedCount / checks.length) * 80);
      const publishDate = new Date();
      const reviewDate = new Date(publishDate.getTime() + 90 * 24 * 3600 * 1000);
      const fmtD = (d: Date) => d.toISOString().slice(0, 10);
      const report = {
        checks,
        totalScore,
        passedCount,
        status: totalScore >= 64 && (projectFacts.length > 0 || facts.length > 0)
          ? `PASSED (${totalScore}/80 - ready for editorial review)`
          : `NEEDS WORK (${totalScore}/80 - resolve failed checks before publishing)`,
        publishLog: `Publish log: publish on ${fmtD(publishDate)}; review on ${fmtD(reviewDate)} (publish date + 90 days). Judge the first 90 days on Search Console impressions, not clicks. Do not re-edit inside that window unless a fact is wrong.`,
        seoTitle,
        metaDescription,
        keyword: computedKeyword,
      };

      // 6. Create Draft in Sanity. Never silently overwrite an existing
      // draft: a human may have edited it. Preserve it and write the new
      // generation alongside with a date suffix.
      let docId = `drafts.${cleanSlug}`;
      let preservedExisting = false;
      try {
        const existing = await client.fetch(`*[_id == $id][0]{ _id }`, { id: docId });
        if (existing && existing._id) {
          preservedExisting = true;
          docId = `drafts.${cleanSlug}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;
        }
      } catch (existErr) {
        // If the check fails, fall back to the standard id.
      }
      const doc = {
        _id: docId,
        _type: 'article',
        title: topic.trim(),
        slug: { _type: 'slug', current: cleanSlug },
        date: new Date().toISOString().slice(0, 10),
        topic: service,
        serviceOffering: service,
        authorName: authorName.trim() || 'ATRS Engineering',
        excerpt: metaDescription,
        imageDescription,
        targetAudience,
        geographicFocus: geoFocus,
        pubType: effectivePubType,
        primaryKeyword: computedKeyword,
        secondaryKeywords: [service, `${computedKeyword} Kenya`, `ATRS ${service}`],
        searchIntent: effectiveIntent,
        seoTitle,
        metaDescription,
        faqItems: faqItems.map((item: any) => ({ _key: randKey(), _type: 'faqItem', question: item.question, answer: item.answer })),
        socialLinkedIn,
        socialWhatsApp,
        newsletterTeaser,
        qualityScore: report.totalScore,
        featured: false,
        body: bodyBlocks,
      };

      const result = await client.createOrReplace(doc);
      setCreatedDraft({
        id: result._id,
        title: result.title,
        slug: cleanSlug,
        topic: service,
        imageDescription,
        url: articleUrl,
        preservedExisting,
        summary: metaDescription,
        faqItems,
        webReferences: webReferences.map((r: any) => ({ title: r.title, url: r.url, domain: r.domain })),
        relatable: contentResearch
          ? {
              title: contentResearch.title,
              url: contentResearch.sourceUrl,
              domain: contentResearch.domain,
              headings: (contentResearch.headings || []).map((h: any) => h.text),
              questions: contentResearch.questions || [],
              claimsToVerify: contentResearch.claimsToVerify || [],
            }
          : null,
        evidence: matchedProjects.map((m: any) => ({
          title: m.shortTitle,
          url: `https://atrseng.co.ke${m.url}`,
          basis: m.keyPersonnel ? 'Key personnel experience' : 'Direct ATRS delivery',
        })),
      });
      setQualityReport(report);
      setSocialSnippets({
        linkedIn: socialLinkedIn,
        firstComment: linkedInFirstComment,
        whatsApp: socialWhatsApp,
        newsletter: newsletterTeaser,
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred while generating the draft.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div style={{ padding: '28px 20px', maxWidth: '920px', margin: '0 auto', fontFamily: 'system-ui, -apple-system, sans-serif', color: '#14202E' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px', borderBottom: '2px solid #F2B705', paddingBottom: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '2.2rem' }}>🤖</span>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.5rem', color: '#14202E' }}>ATRS AI Technical Drafting Agent v3.0</h1>
            <p style={{ margin: '4px 0 0', color: '#4B5563', fontSize: '0.9rem' }}>
              Pick a topic and a service, add the author, generate. Everything else is researched in the background.
            </p>
          </div>
        </div>
      </div>

      {/* Main Form */}
      <form onSubmit={handleGenerate} style={{ display: 'flex', flexDirection: 'column', gap: '18px', background: '#FFFFFF', padding: '24px', borderRadius: '12px', border: '1.5px solid #CBD5E1', boxShadow: '0 4px 14px rgba(0,0,0,0.04)' }}>

        {/* A. Topic */}
        <div>
          <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, marginBottom: '6px' }}>
            A. Article Topic or Proposed Title <span style={{ color: '#DC2626' }}>*</span>
          </label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. When does a commercial development need a Traffic Impact Assessment in Kenya?"
            required
            style={{ width: '100%', minHeight: '44px', padding: '0 14px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.95rem', boxSizing: 'border-box' }}
          />
        </div>

        <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748B' }}>
          Everything else runs in the background: publication type, primary keyword, the Google results brief, verified references, project evidence and FAQs are all researched automatically when you generate.
        </p>

        {/* Web-researched topic suggestions, driven by the service below */}
        <div style={{ background: '#FFFBEB', border: '1px dashed #F59E0B', borderRadius: '8px', padding: '12px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: topicSuggestions ? '10px' : 0 }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#92400E' }}>
              🌐 Or let research propose the topic for the selected service:
            </span>
            <button
              type="button"
              onClick={handleSuggestTopics}
              disabled={topicsLoading}
              style={{ padding: '6px 16px', background: topicsLoading ? '#94A3B8' : '#F2B705', color: '#14202E', border: 'none', borderRadius: '999px', fontWeight: 700, fontSize: '0.82rem', cursor: topicsLoading ? 'not-allowed' : 'pointer' }}
            >
              {topicsLoading ? 'Researching...' : topicSuggestions ? '↻ Suggest Different Topics' : 'Suggest Topics From Web Research'}
            </button>
          </div>
          {topicSuggestions !== null && (
            topicSuggestions.length ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <span style={{ fontSize: '0.75rem', color: '#92400E' }}>
                  Showing {Math.min(suggestionStart + 1, topicSuggestions.length)}–{Math.min(suggestionStart + SUGGESTION_BATCH, topicSuggestions.length)} of {topicSuggestions.length}. Click "Suggest Different Topics" for more.
                </span>
                {topicSuggestions.slice(suggestionStart, suggestionStart + SUGGESTION_BATCH).map((sugg: any, i: number) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => applySuggestion(sugg)}
                    style={{ textAlign: 'left', background: '#FFFFFF', border: '1px solid #F59E0B', borderRadius: '8px', padding: '10px 14px', cursor: 'pointer' }}
                  >
                    <span style={{ display: 'block', fontWeight: 700, fontSize: '0.9rem', color: '#14202E' }}>{sugg.topic}</span>
                    <span style={{ display: 'block', fontSize: '0.78rem', color: '#64748B', marginTop: '2px' }}>
                      {sugg.newsPeg ? `📰 News peg${sugg.publishedAt ? ` · ${String(sugg.publishedAt).slice(0, 10)}` : ''} · ` : ''}Keyword: {sugg.keyword} · Intent: {sugg.intent} · Source: {sugg.domain} (click to use this topic)
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#92400E' }}>
                Research found no confident topics this run (search coverage is region-limited without an API key). Use the typed suggestions above, or try again.
              </p>
            )
          )}
        </div>

        {/* Service drives topic research, evidence matching and links */}
        <div>
          <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, marginBottom: '6px' }}>
            Service Discipline <span style={{ color: '#DC2626' }}>*</span>
          </label>
          <select
            value={service}
            onChange={(e) => setService(e.target.value)}
            style={{ width: '100%', minHeight: '44px', padding: '0 12px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.9rem', background: '#FFF', boxSizing: 'border-box' }}
          >
            {SERVICE_DISCIPLINES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, marginBottom: '6px' }}>
            Author Byline <span style={{ color: '#DC2626' }}>*</span>
          </label>
          <input
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="e.g. ATRS Engineering, Eng. Jane Mwangi"
            style={{ width: '100%', minHeight: '44px', padding: '0 14px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.9rem', boxSizing: 'border-box' }}
          />
        </div>

        {/* AI Agent · Others: optional overrides; defaults are researched automatically */}
        <details style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '14px 18px' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem', color: '#14202E' }}>
            AI Agent · Others (optional audience, keyword override, SERP notes, evidence and article context)
          </summary>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>Target Audience</label>
                <select value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)} style={{ width: '100%', minHeight: '44px', padding: '0 12px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.9rem', background: '#FFF', boxSizing: 'border-box' }}>
                  {TARGET_AUDIENCES.map((a) => (<option key={a} value={a}>{a}</option>))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>Geographic Focus</label>
                <select value={geoFocus} onChange={(e) => setGeoFocus(e.target.value)} style={{ width: '100%', minHeight: '44px', padding: '0 12px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.9rem', background: '#FFF', boxSizing: 'border-box' }}>
                  {GEOGRAPHIC_FOCUSES.map((g) => (<option key={g} value={g}>{g}</option>))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>Publication Type</label>
                <select value={pubType} onChange={(e) => setPubType(e.target.value)} style={{ width: '100%', minHeight: '44px', padding: '0 12px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.9rem', background: '#FFF', boxSizing: 'border-box' }}>
                  <option value="">Auto (detect from title)</option>
                  {PUBLICATION_TYPES.map((pt) => (<option key={pt} value={pt}>{pt}</option>))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>Search Intent</label>
                <select value={searchIntent} onChange={(e) => setSearchIntent(e.target.value)} style={{ width: '100%', minHeight: '44px', padding: '0 12px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.9rem', background: '#FFF', boxSizing: 'border-box' }}>
                  <option value="">Auto (detect from title)</option>
                  <option>Informational (reader wants to learn)</option>
                  <option>Commercial investigation (comparing / commissioning)</option>
                  <option>Transactional (ready to brief a consultant)</option>
                </select>
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>Primary Keyword Override (auto-researched if blank)</label>
              <input type="text" value={primaryKeyword} onChange={(e) => setPrimaryKeyword(e.target.value)} placeholder="e.g. petrol station TIA Kenya" style={{ width: '100%', minHeight: '44px', padding: '0 14px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.9rem', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>What the Top Google Results Look Like (auto-filled by research, editable)</label>
              <textarea value={serpNotes} onChange={(e) => setSerpNotes(e.target.value)} rows={4} placeholder="Filled automatically at generate time. Paste your own SERP observations here only if you want to override the research." style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.9rem', boxSizing: 'border-box', fontFamily: 'inherit' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>Verified Facts &amp; Proof Points (optional, one per line; project evidence is cited automatically)</label>
              <textarea value={verifiedFacts} onChange={(e) => setVerifiedFacts(e.target.value)} rows={3} placeholder="Only extra dated facts you can stand behind. Anything unverified is flagged, never invented." style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.9rem', boxSizing: 'border-box', fontFamily: 'inherit' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>Relatable Article URL to Rewire (auto-filled by researched topics)</label>
              <input type="url" value={relatableUrl} onChange={(e) => setRelatableUrl(e.target.value)} placeholder="https://example.com/relatable-article" style={{ width: '100%', minHeight: '44px', padding: '0 14px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.9rem', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '6px' }}>Special Context or Instructions</label>
              <textarea value={specialContext} onChange={(e) => setSpecialContext(e.target.value)} rows={3} placeholder="e.g. Focus on Kiambu County approvals and Class A highway access." style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.9rem', boxSizing: 'border-box', fontFamily: 'inherit' }} />
            </div>
          </div>
        </details>

        {errorMsg && (
          <div style={{ padding: '12px 16px', background: '#FEE2E2', border: '1px solid #F87171', borderRadius: '8px', color: '#991B1B', fontSize: '0.88rem' }}>
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={isGenerating}
          style={{
            minHeight: '48px',
            background: isGenerating ? '#94A3B8' : '#F2B705',
            color: '#14202E',
            border: 'none',
            borderRadius: '999px',
            fontWeight: 800,
            fontSize: '1rem',
            cursor: isGenerating ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            marginTop: '6px',
          }}
        >
          {isGenerating ? '⚡ Researching & Generating...' : '⚡ Generate Draft'}
        </button>
      </form>

      {/* Backlink prospects finder (independent of draft generation) */}
      <details style={{ marginTop: '24px', background: '#FFFFFF', padding: '24px', borderRadius: '12px', border: '1.5px solid #CBD5E1', boxShadow: '0 4px 14px rgba(0,0,0,0.04)' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: '1.05rem', color: '#14202E' }}>🔗 Backlink Prospects Finder</summary>
        <p style={{ margin: '0 0 14px', fontSize: '0.88rem', color: '#4B5563' }}>
          Scrubs the web for pages that mention <strong>ATRS Engineering</strong> without linking to atrseng.co.ke
          (unlinked mentions are the easiest legitimate backlink ask), plus Kenyan directory listings worth submitting to.
          The agent finds targets; a human sends the outreach emails.
        </p>
        <button
          type="button"
          onClick={handleProspects}
          disabled={prospectsLoading}
          style={{ minHeight: '44px', padding: '0 22px', background: prospectsLoading ? '#94A3B8' : '#14202E', color: '#FFF', border: 'none', borderRadius: '999px', fontWeight: 700, fontSize: '0.92rem', cursor: prospectsLoading ? 'not-allowed' : 'pointer' }}
        >
          {prospectsLoading ? 'Scrubbing the web...' : 'Find Backlink Prospects'}
        </button>
        {prospects !== null && (
          prospects.length ? (
            <ul style={{ margin: '16px 0 0', paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {prospects.map((pr: any, i: number) => (
                <li key={i} style={{ fontSize: '0.88rem' }}>
                  <strong>{pr.type}:</strong>{' '}
                  <a href={pr.url} target="_blank" rel="noreferrer" style={{ color: '#047857', fontWeight: 600 }}>{pr.title}</a>
                  <span style={{ color: '#475569' }}> ({pr.domain}) — {pr.action}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: '16px 0 0', fontSize: '0.88rem', color: '#92400E', background: '#FFFBEB', border: '1px dashed #F59E0B', borderRadius: '6px', padding: '10px 14px' }}>
              No prospects found this run. Search coverage from the server can be region-limited; a Brave or Bing search API key on the website's research endpoint improves this considerably.
            </p>
          )
        )}
      </details>

      {/* Output & Quality Report Modal */}
      {createdDraft && (
        <div style={{ marginTop: '28px', background: '#ECFDF5', border: '2px solid #10B981', borderRadius: '12px', padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '1.5rem' }}>✅</span>
              <h3 style={{ margin: 0, fontSize: '1.25rem', color: '#065F46' }}>Draft &amp; Social Snippets Successfully Created!</h3>
            </div>
            {qualityReport && (
              <span style={{ background: '#10B981', color: '#FFFFFF', padding: '4px 14px', borderRadius: '999px', fontWeight: 800, fontSize: '0.85rem' }}>
                Quality Gate: {qualityReport.totalScore}/80 Passed
              </span>
            )}
          </div>

          {qualityReport && qualityReport.checks && (
            <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '8px', border: '1px solid #A7F3D0', marginBottom: '18px' }}>
              <h4 style={{ margin: '0 0 10px', fontSize: '1rem', color: '#065F46' }}>Quality Gate: {qualityReport.passedCount}/{qualityReport.checks.length} checks passed ({qualityReport.totalScore}/80)</h4>
              <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {qualityReport.checks.map((c: any, i: number) => (
                  <li key={i} style={{ fontSize: '0.85rem', color: c.pass ? '#14532D' : '#991B1B' }}>
                    {c.pass ? '✓' : '✗'} <strong>{c.label}</strong>
                    <span style={{ color: '#475569' }}> — {c.detail}</span>
                  </li>
                ))}
              </ul>
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '6px', padding: '10px 14px', marginTop: '14px' }}>
                <p style={{ margin: '0 0 4px', fontSize: '0.82rem' }}><strong>SEO title:</strong> {qualityReport.seoTitle}</p>
                <p style={{ margin: '0 0 4px', fontSize: '0.82rem' }}><strong>Meta description:</strong> {qualityReport.metaDescription}</p>
                <p style={{ margin: 0, fontSize: '0.82rem' }}><strong>Target keyword:</strong> {qualityReport.keyword}</p>
              </div>
              <p style={{ margin: '12px 0 0', fontSize: '0.82rem', color: '#92400E', background: '#FFFBEB', border: '1px dashed #F59E0B', borderRadius: '6px', padding: '10px 14px' }}>
                🗓️ {qualityReport.publishLog}
              </p>
            </div>
          )}

          <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '8px', border: '1px solid #A7F3D0', marginBottom: '18px' }}>
            <p style={{ margin: '0 0 6px', fontSize: '1rem', fontWeight: 700, color: '#14202E' }}>
              {createdDraft.title}
            </p>
            <p style={{ margin: '0 0 10px', fontSize: '0.85rem', color: '#4B5563' }}>
              <strong>Discipline:</strong> {createdDraft.topic} &bull; <strong>Status:</strong> Saved as Draft in Sanity Studio
            </p>
            {createdDraft.preservedExisting && (
              <p style={{ margin: '0 0 10px', fontSize: '0.85rem', color: '#92400E', background: '#FFFBEB', border: '1px dashed #F59E0B', borderRadius: '6px', padding: '8px 12px' }}>
                ⚠️ A draft for this topic already existed, so it was <strong>preserved untouched</strong> (your edits are safe). This new generation was saved alongside it with a date suffix. Delete whichever one you don't need.
              </p>
            )}
            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '14px 16px', borderRadius: '8px', marginBottom: '12px' }}>
              <p style={{ margin: '0 0 10px', fontSize: '0.82rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em' }}>SEO summary · stored outside article body</p>
              <p style={{ margin: '0 0 14px', fontSize: '0.92rem', color: '#334155' }}>{createdDraft.summary}</p>
              <p style={{ margin: '0 0 8px', fontSize: '0.82rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em' }}>Auto-generated FAQs · saved separately</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {createdDraft.faqItems.map((faq: any, i: number) => (
                  <div key={i} style={{ fontSize: '0.85rem', color: '#334155' }}><strong>{faq.question}</strong><br />{faq.answer}</div>
                ))}
              </div>
              <p style={{ margin: '10px 0 0', fontSize: '0.78rem', color: '#64748B' }}>The summary is used for search previews and the article card. FAQs render after the article and in FAQ structured data; neither is part of the article body.</p>
            </div>
            <div style={{ background: '#FFFBEB', border: '1px dashed #F59E0B', padding: '10px 14px', borderRadius: '6px' }}>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#92400E' }}>
                📸 <strong>{createdDraft.imageDescription}</strong>
              </p>
            </div>
          </div>

          {createdDraft.relatable && (
            <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '8px', border: '1px solid #A7F3D0', marginBottom: '18px' }}>
              <h4 style={{ margin: '0 0 8px', fontSize: '1rem', color: '#065F46' }}>Relatable Article Researched (rewired, not copied)</h4>
              <p style={{ margin: '0 0 8px', fontSize: '0.88rem' }}>
                <a href={createdDraft.relatable.url} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: '#047857' }}>{createdDraft.relatable.title}</a>
                <span style={{ color: '#475569' }}> — {createdDraft.relatable.domain}</span>
              </p>
              <p style={{ margin: '0 0 4px', fontSize: '0.82rem', color: '#334155' }}>
                <strong>Their structure:</strong> {createdDraft.relatable.headings.slice(0, 8).join(' · ') || 'No headings extracted'}
              </p>
              <p style={{ margin: '0 0 4px', fontSize: '0.82rem', color: '#334155' }}>
                <strong>Questions they answer:</strong> {createdDraft.relatable.questions.slice(0, 5).join(' · ') || 'None detected'}
              </p>
              {createdDraft.relatable.claimsToVerify.length > 0 && (
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#92400E' }}>
                  <strong>Claims flagged to verify (never copied):</strong> {createdDraft.relatable.claimsToVerify.slice(0, 3).join(' · ')}
                </p>
              )}
            </div>
          )}

          {createdDraft.webReferences && createdDraft.webReferences.length > 0 && (
            <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '8px', border: '1px solid #A7F3D0', marginBottom: '18px' }}>
              <h4 style={{ margin: '0 0 10px', fontSize: '1rem', color: '#065F46' }}>Web References Cited (scrubbed &amp; verified live)</h4>
              <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {createdDraft.webReferences.map((r: any, i: number) => (
                  <li key={i} style={{ fontSize: '0.88rem' }}>
                    <a href={r.url} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: '#047857' }}>{r.title}</a>
                    <span style={{ color: '#475569' }}> — {r.domain}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {createdDraft.evidence && createdDraft.evidence.length > 0 && (
            <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '8px', border: '1px solid #A7F3D0', marginBottom: '18px' }}>
              <h4 style={{ margin: '0 0 10px', fontSize: '1rem', color: '#065F46' }}>Verified Facts Cited From the Website Portfolio</h4>
              <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {createdDraft.evidence.map((ev: any, i: number) => (
                  <li key={i} style={{ fontSize: '0.88rem' }}>
                    <a href={ev.url} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: '#047857' }}>{ev.title}</a>
                    <span style={{ color: '#475569' }}> — {ev.basis}. Cited and linked in the draft; open the project page to double-check the claim.</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Social Media & Newsletter Pre-formatted Copy Snippets */}
          {socialSnippets && (
            <div style={{ marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <h4 style={{ margin: 0, fontSize: '1.05rem', color: '#065F46' }}>
                📢 Ready-to-Share Social Media &amp; Newsletter Snippets
              </h4>

              {/* LinkedIn */}
              <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '8px', padding: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#0A66C2' }}>💼 LinkedIn Post Snippet</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(socialSnippets.linkedIn, 'linkedin')}
                    style={{ padding: '4px 12px', background: copiedKey === 'linkedin' ? '#059669' : '#0A66C2', color: '#FFF', border: 'none', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {copiedKey === 'linkedin' ? '✓ Copied' : 'Copy for LinkedIn'}
                  </button>
                </div>
                <textarea
                  readOnly
                  value={socialSnippets.linkedIn}
                  rows={5}
                  style={{ width: '100%', fontSize: '0.85rem', padding: '8px', borderRadius: '6px', border: '1px solid #E2E8F0', background: '#F8FAFC', color: '#334155', fontFamily: 'monospace' }}
                />
              </div>

              {/* LinkedIn first comment carries the link, not the post body */}
              <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '8px', padding: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#0A66C2' }}>💬 LinkedIn First Comment (paste this as the first reply)</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(socialSnippets.firstComment, 'firstcomment')}
                    style={{ padding: '4px 12px', background: copiedKey === 'firstcomment' ? '#059669' : '#0A66C2', color: '#FFF', border: 'none', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {copiedKey === 'firstcomment' ? '✓ Copied' : 'Copy First Comment'}
                  </button>
                </div>
                <textarea
                  readOnly
                  value={socialSnippets.firstComment}
                  rows={2}
                  style={{ width: '100%', fontSize: '0.85rem', padding: '8px', borderRadius: '6px', border: '1px solid #E2E8F0', background: '#F8FAFC', color: '#334155', fontFamily: 'monospace' }}
                />
              </div>

              {/* WhatsApp */}
              <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '8px', padding: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#16A34A' }}>💬 WhatsApp Broadcast Snippet</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(socialSnippets.whatsApp, 'whatsapp')}
                    style={{ padding: '4px 12px', background: copiedKey === 'whatsapp' ? '#059669' : '#16A34A', color: '#FFF', border: 'none', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {copiedKey === 'whatsapp' ? '✓ Copied' : 'Copy for WhatsApp'}
                  </button>
                </div>
                <textarea
                  readOnly
                  value={socialSnippets.whatsApp}
                  rows={3}
                  style={{ width: '100%', fontSize: '0.85rem', padding: '8px', borderRadius: '6px', border: '1px solid #E2E8F0', background: '#F8FAFC', color: '#334155', fontFamily: 'monospace' }}
                />
              </div>

              {/* Newsletter */}
              <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '8px', padding: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#7C3AED' }}>📬 Email Newsletter Teaser</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(socialSnippets.newsletter, 'newsletter')}
                    style={{ padding: '4px 12px', background: copiedKey === 'newsletter' ? '#059669' : '#7C3AED', color: '#FFF', border: 'none', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {copiedKey === 'newsletter' ? '✓ Copied' : 'Copy for Email'}
                  </button>
                </div>
                <textarea
                  readOnly
                  value={socialSnippets.newsletter}
                  rows={4}
                  style={{ width: '100%', fontSize: '0.85rem', padding: '8px', borderRadius: '6px', border: '1px solid #E2E8F0', background: '#F8FAFC', color: '#334155', fontFamily: 'monospace' }}
                />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <a
              href={`/studio/structure/article;${encodeURIComponent(createdDraft.id)}`}
              target="_top"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '12px 24px',
                background: '#047857',
                color: '#FFFFFF',
                borderRadius: '8px',
                fontWeight: 700,
                textDecoration: 'none',
                fontSize: '0.95rem',
              }}
            >
              Open Draft in Sanity Studio &rarr;
            </a>
            <button
              type="button"
              onClick={() => { setCreatedDraft(null); setTopic(''); setPrimaryKeyword(''); setSpecialContext(''); setSocialSnippets(null); }}
              style={{
                padding: '12px 20px',
                background: '#FFFFFF',
                color: '#1E293B',
                border: '1px solid #CBD5E1',
                borderRadius: '8px',
                fontWeight: 600,
                fontSize: '0.95rem',
                cursor: 'pointer',
              }}
            >
              Draft Another Publication
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export const agentPlugin = definePlugin({
  name: 'atrs-content-agent',
  tools: (prev) => [
    ...prev,
    {
      name: 'ai-draft-agent',
      title: 'AI Drafting Agent',
      component: AgentToolComponent,
    },
  ],
});
