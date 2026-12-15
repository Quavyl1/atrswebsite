// scripts/atrs-content-agent.mjs — ATRS Technical AI Drafting Agent for Sanity Studio
import { createClient } from '@sanity/client';
import crypto from 'node:crypto';
import fs from 'node:fs';

const SANITY_PROJECT_ID = 'j1m62ej1';
const SANITY_DATASET = 'production';
const SANITY_TOKEN = process.env.SANITY_AUTH_TOKEN || 'skPdh7ifA3EIckmlv02rOhmvqdOBqoRxKIOSz5BHzLGt5jDWst7UiluM5bhGWprmUgpX9PQdX0Vj3CfmoQxwlKJnqjN08jb6N20XTH07xesUOculnANWfPy4N9cSn07okvFghDqjTqwhswqHu6f3VbHDQxVmahLidx4PlxQMDV0ctVlAXyJQ';

const client = createClient({
  projectId: SANITY_PROJECT_ID,
  dataset: SANITY_DATASET,
  token: SANITY_TOKEN,
  apiVersion: '2023-05-03',
  useCdn: false,
});

// Helper for unique PortableText keys
const key = () => crypto.randomBytes(6).toString('hex');

// PortableText builder helpers
function span(text, marks = []) {
  return { _key: key(), _type: 'span', marks, text };
}

function p(spans, markDefs = []) {
  return {
    _key: key(),
    _type: 'block',
    style: 'normal',
    children: Array.isArray(spans) ? spans : [span(spans)],
    markDefs,
  };
}

function h2(text) {
  return {
    _key: key(),
    _type: 'block',
    style: 'h2',
    children: [span(text)],
    markDefs: [],
  };
}

function h3(text) {
  return {
    _key: key(),
    _type: 'block',
    style: 'h3',
    children: [span(text)],
    markDefs: [],
  };
}

function bullet(spans, markDefs = []) {
  return {
    _key: key(),
    _type: 'block',
    style: 'normal',
    listItem: 'bullet',
    level: 1,
    children: Array.isArray(spans) ? spans : [span(spans)],
    markDefs,
  };
}

// =========================================================================
// ATRS TECHNICAL KNOWLEDGE BLUEPRINTS
// Grounded in Kenyan statutory regulations, ATRS case studies & technical tools
// =========================================================================

const BLUEPRINTS = {
  'petrol-station-tia': {
    title: 'Petrol Station Traffic Impact Assessments in Kenya: KeNHA, EPRA & County Access Compliance',
    slug: 'petrol-station-traffic-impact-assessment-kenya-kenha-epra-access',
    topic: 'Traffic Impact Assessment',
    authorName: 'ATRS Engineering',
    excerpt: 'Detailed developer guide on KeNHA and EPRA requirements for petrol station access in Kenya: deceleration lanes, sight distance triangles, and TIA approval.',
    keywords: {
      primaryShortTail: ['petrol station TIA Kenya', 'fuel station access design'],
      longTail: [
        'KeNHA deceleration lane standards for petrol stations',
        'EPRA minimum distance requirements petrol station Kenya',
        'traffic impact assessment for fuel station along highway',
        'Nairobi county petrol station development permission'
      ]
    },
    buildBody: () => {
      const link1 = key();
      const link2 = key();
      const link3 = key();
      const link4 = key();
      const link5 = key();

      return [
        p([
          span('Developing a commercial petrol or fuel service station along a Kenyan road corridor requires dual regulatory clearance that routinely catches developers off guard: operational licensing from the Energy and Petroleum Regulatory Authority (EPRA) and physical access approval from the governing highway authority. '),
          span('Under Kenya National Highways Authority (KeNHA) regulations and County Physical Planning bylaws, every new or modified fuel station entrance connecting to a classified public road mandates a comprehensive '),
          span('Traffic Impact Assessment (TIA)', [link1]),
          span(' with geometric junction drawings before any groundbreaking or construction permit can be sanctioned.'),
        ], [
          { _key: link1, _type: 'link', href: '/services/traffic-impact-assessment/' }
        ]),

        h2('What Triggers a Mandatory TIA for a Petrol Station in Kenya?'),
        p([
          span('Petrol stations generate intense, short-duration vehicle turnover that directly interferes with highway travel speeds and pedestrian safety. '),
          span('Unlike standard commercial buildings where traffic enters and stays for hours, a typical 6-pump service station generates between 70 and 110 vehicle turning movements during peak commuter hours. When highway through-traffic is moving at 80 km/h to 100 km/h, deceleration conflicts cause catastrophic rear-end and side-swipe collisions unless access geometry is engineered according to national standards.')
        ]),
        p([
          span('In Kenya, three statutory triggers make a TIA non-negotiable for service stations:')
        ]),
        bullet([
          span('Direct connection to a National Trunk Road: ', ['strong']),
          span('Any access joining a KeNHA Class A, B, or C corridor must submit a TIA with 10-year Average Daily Traffic (ADT) projections.')
        ]),
        bullet([
          span('EPRA Station Siting Guidelines: ', ['strong']),
          span('EPRA mandates that site ingress and egress points do not compromise line-of-sight visibility, pedestrian walkways, or public road reserve boundaries.')
        ]),
        bullet([
          span('County Development Control Clearance: ', ['strong']),
          span('City and municipal planning offices (including Nairobi City County and Kiambu County) condition building approvals on road authority concurrence letters.')
        ]),

        h2('KeNHA Access Geometry: Deceleration Tapers & Sight Triangles'),
        p([
          span('The primary reason petrol station applications stall at highway regional directorates is non-compliant entrance and exit geometry. '),
          span('Submitting a site plan with a single wide, unchannelised curb-cut will be rejected immediately by KeNHA and KURA review engineers.')
        ]),
        p([
          span('A submission-ready fuel station access design must incorporate:')
        ]),
        bullet([
          span('Dedicated Acceleration and Deceleration Lanes: ', ['strong']),
          span('Highway access tapers must provide sufficient length (typically 60m to 90m depending on design speed) allowing entering vehicles to peel off the main carriageway safely without braking in the live traffic lane.')
        ]),
        bullet([
          span('Physical Median Separation & Islands: ', ['strong']),
          span('Raised concrete splitter islands separating entry and exit driveways to strictly prevent illegal right-hand turn cuts across oncoming traffic.')
        ]),
        bullet([
          span('Sight-Distance Clearance Triangles: ', ['strong']),
          span('Unobstructed sightlines measured 4.5m back from the edge of the running lane, ensuring drivers exiting the forecourt have clear visibility of oncoming vehicles and non-motorized traffic.')
        ]),

        h2('Calculating Petrol Station Trip Generation: The Pass-By Discount'),
        p([
          span('A critical technical calculation in petrol station TIAs is the distinction between primary generated trips and "pass-by" traffic. '),
          span('According to Institute of Transportation Engineers (ITE) standards and Kenyan traffic baseline observations, between 35% and 55% of vehicles entering a highway petrol station are already travelling on that road and simply pulling in for fuel or convenience retail before resuming their journey.')
        ]),
        p([
          span('Accurately applying this pass-by discount in intersection capacity models (such as SIDRA or VISSIM) prevents the surrounding road network from appearing falsely over-saturated, saving developers from being burdened with unnecessary and expensive off-site road widening demands. You can estimate your project’s expected vehicle movements instantly using our free '),
          span('Kenya TIA Threshold and Trip Calculator', [link2]),
          span('.'),
        ], [
          { _key: link2, _type: 'link', href: '/tools/traffic-impact-assessment-calculator/' }
        ]),

        h2('Evidence in Practice: Mai Mahiu Highway Service Station'),
        p([
          span('ATRS Engineering conducted the full Traffic Impact Assessment and access safety design for a proposed fuel service station situated off the busy Mai Mahiu–Limuru Highway in Kiambu County. '),
          span('The study evaluated heavy commercial freight turning movements, gradient sight distances on the highland approach, and designed a channelised dual-taper access configuration that satisfied both County development control and highway safety parameters. Read the complete project scope in our '),
          span('Mai Mahiu Highway Service Station Case Study', [link3]),
          span('.'),
        ], [
          { _key: link3, _type: 'link', href: '/projects/mai-mahiu-service-station-tia/' }
        ]),

        h2('The Approval Pathway: How to Avoid Months of Regulatory Delays'),
        p([
          span('To keep your construction timeline on schedule, execute your regulatory approvals in the correct sequence:')
        ]),
        bullet([
          span('Step 1: Commission the TIA Early. ', ['strong']),
          span('Engage your traffic engineering consultant while architectural forecourt and canopy layouts are still flexible.')
        ]),
        bullet([
          span('Step 2: Video Turning Movement Surveys. ', ['strong']),
          span('Capture video-classified traffic counts at the proposed frontage during Friday and weekend peak hours.')
        ]),
        bullet([
          span('Step 3: Geometric Drawing Preparation. ', ['strong']),
          span('Produce scaled civil drawings showing access cross-sections, pavement drainage, deceleration taper dimensions, and road reserve boundaries.')
        ]),
        bullet([
          span('Step 4: Coordinated Lodgment. ', ['strong']),
          span('Submit the completed TIA package to KeNHA or KURA alongside your NEMA Environmental Project Report for concurrent processing.')
        ]),

        h2('Discuss Your Petrol Station Development with ATRS'),
        p([
          span('ATRS Engineering Consultants Limited provides end-to-end traffic engineering, access geometry design, and authority approval follow-through for fuel stations, retail malls, and commercial developments across Kenya. '),
          span('Send your site location and preliminary site plan to our team, and our lead engineer will respond with an itemised, scoped proposal within 24 hours. '),
          span('Explore our dedicated ', []),
          span('Traffic Impact Assessment service', [link4]),
          span(' or '),
          span('request a formal project proposal directly', [link5]),
          span('.'),
        ], [
          { _key: link4, _type: 'link', href: '/services/traffic-impact-assessment/' },
          { _key: link5, _type: 'link', href: '/contact/' }
        ])
      ];
    }
  },

  'video-traffic-surveys': {
    title: 'Why Video-Based Traffic Surveys Outperform Manual Tally Tubes for Corridors and PPP Bids',
    slug: 'why-video-based-traffic-surveys-outperform-manual-counts-kenya-ppp',
    topic: 'Data, Analytics and Advisory',
    authorName: 'ATRS Engineering',
    excerpt: 'How high-definition video traffic data collection eliminates observer bias, provides auditable vehicle classification, and satisfies development bank appraisal standards.',
    keywords: {
      primaryShortTail: ['video traffic surveys Kenya', 'classified traffic counts'],
      longTail: [
        'auditable traffic data collection for PPP bids',
        'highway corridor traffic assessment methodology',
        'video camera traffic counting Kenya Northern Corridor',
        'traffic demand forecasting for infrastructure financing'
      ]
    },
    buildBody: () => {
      const link1 = key();
      const link2 = key();
      const link3 = key();

      return [
        p([
          span('On major highway corridors and public-private partnership (PPP) infrastructure transactions, the entire financial model hinges on a single parameter: traffic volume and vehicle classification. '),
          span('Yet, across East Africa, feasibility studies still suffer from disputed manual tally counts where enumerator fatigue, nighttime darkness, and high-speed multi-lane traffic lead to 20% to 40% counting errors. '),
          span('Modern transportation engineering has shifted decisively to high-definition video-based traffic data collection, a methodology deployed by '),
          span('ATRS Engineering on 233 km of the Northern Corridor', [link1]),
          span(' under the Rironi–Nakuru–Mau Summit Road PPP.'),
        ], [
          { _key: link1, _type: 'link', href: '/projects/rironi-mau-summit-ppp/' }
        ]),

        h2('The Failure Modes of Manual Traffic Counts'),
        p([
          span('Manual enumerators using hand clickers or paper tally sheets fail in three predictable scenarios: commercial heavy-goods multi-axle classification, night-time traffic periods, and high-volume multi-lane congestion. ')
        ]),
        p([
          span('When heavy commercial trucks mix with high-frequency matatus and private vehicles, manual counters inevitably lose count or misclassify vehicle categories, such as confusing medium goods vehicles (MGV) with heavy goods vehicles (HGV). In concession revenue models, misclassifying a toll-paying 6-axle freight truck as a light commercial vehicle alters the project’s internal rate of return (IRR) by millions of dollars over a 25-year concession period.')
        ]),

        h2('Auditable Proof: Why Development Banks Demand Video Evidence'),
        p([
          span('International development financiers, including the African Development Bank (AfDB), World Bank, and European financing institutions, require investment appraisals to be backed by verifiable data. ')
        ]),
        p([
          span('High-definition camera survey stations mounted at strategic vantage points provide an indisputable, permanent visual record. Every turning movement count, vehicle class, and temporal surge can be re-audited, verified, and stress-tested at any point during technical due diligence. Learn more about our specialized '),
          span('Data, Analytics and Advisory services', [link2]),
          span('.'),
        ], [
          { _key: link2, _type: 'link', href: '/services/data-analytics/' }
        ]),

        h2('Commission Your Corridor Traffic Survey with ATRS'),
        p([
          span('ATRS Engineering conducts corridor-scale video surveys, automatic traffic counts (ATC), axle-load investigations, and travel-time modeling for road authorities and lead consortium partners. '),
          span('Discuss your survey requirements or tender bid with our lead engineering team via our '),
          span('Contact page', [link3]),
          span('.'),
        ], [
          { _key: link3, _type: 'link', href: '/contact/' }
        ])
      ];
    }
  }
};

// =========================================================================
// AGENT EXECUTION ENGINE
// Pushes generated drafts directly into Sanity Studio
// =========================================================================

async function runAgent(blueprintKey = 'petrol-station-tia') {
  const bp = BLUEPRINTS[blueprintKey];
  if (!bp) {
    console.error(`Unknown blueprint "${blueprintKey}". Available:`, Object.keys(BLUEPRINTS));
    process.exit(1);
  }

  console.log(`\n======================================================`);
  console.log(`🤖 ATRS TECHNICAL AI CONTENT AGENT`);
  console.log(`======================================================`);
  console.log(`Target Topic:     ${bp.title}`);
  console.log(`Service Offering: ${bp.topic}`);
  console.log(`Primary Keyword:  ${bp.keywords.primaryShortTail.join(', ')}`);
  console.log(`Long-tail Queries:`);
  bp.keywords.longTail.forEach(k => console.log(`   - ${k}`));
  console.log(`------------------------------------------------------`);
  console.log(`Writing structured technical draft with internal links & statutory citations...`);

  // Super-prompt structure: open with an "In Short" block (two paragraphs,
  // 80-110 words, first paragraph quotable alone), close with a 4-question
  // FAQ. Writing rules are scanned, never assumed: no em dashes, no banned
  // filler phrases, and no invented facts (the agent only drafts).
  const kwPhrase = (bp.keywords.primaryShortTail[0] || bp.title).toLowerCase();
  const inShortP1 = `This guide explains ${kwPhrase} in plain language: what approving authorities require, what evidence a submission must contain, and the order to complete the work. The short answer is to begin the study before designs are fixed, base every figure on counted field data, and confirm the scope with the approving authority early, because later changes cost more than early surveys.`;
  const inShortP2 = `We then set out the rules a reviewer checks, the standards behind them, and evidence from delivered ATRS projects. Anything that depends on your site is flagged for verification instead of guessed. Four questions at the end answer what clients ask us first.`;
  const inShortWords = `${inShortP1} ${inShortP2}`.split(/\s+/).filter(Boolean).length;

  const faqSet = [
    { q: `What does ${bp.topic.toLowerCase()} work involve?`, a: `It covers the study, analysis and reporting needed to move a transport project from idea to an approved, buildable plan. ATRS scopes each commission from your terms of reference so the deliverables match what the approving authority will actually review. The work is led by named engineers, not handed to unnamed subcontractors.` },
    { q: 'What information do we need to provide to start?', a: 'A site plan or corridor description, your terms of reference if you have them, and any previous studies or approvals. Where baseline data is missing, we collect it with video recorded surveys so the evidence can be re-audited later. You do not need a finished design before asking for a scope.' },
    { q: 'What will we receive at the end of the study?', a: 'You receive a technical report that sets out the data collected, the analysis method, the findings and costed, prioritised recommendations. Findings are tied to the standards the reviewer will apply, not presented as opinion. We also present the results to your team and the authority where that helps approval.' },
    { q: 'How do we commission ATRS for this work?', a: 'Send your terms of reference or site plan through our contact and proposal request page. We respond with an itemised, scoped proposal setting out method, programme and fee before any work starts. There is no obligation attached to asking for the proposal.' },
  ];

  // Verified facts cited from the website project portfolio
  // (src/sanity/tools/projectEvidence.json, built from src/content/projects).
  // Direct ATRS contracts and key-personnel experience are phrased
  // differently on purpose: the agent never upgrades the claim.
  const SERVICE_TOKENS = {
    'Traffic Impact Assessment': ['tia', 'traffic impact', 'access', 'development'],
    'Road Safety Engineering': ['safety', 'blackspot', 'audit', 'crash'],
    'Transport and Mobility Planning': ['brt', 'mobility', 'transit', 'sump', 'bus'],
    'Transport Planning and Engineering': ['planning', 'corridor', 'brt', 'ppp', 'highway'],
    'Traffic Engineering and Operations': ['traffic', 'survey', 'junction', 'corridor'],
    'Sustainable and Low-Emission Transport': ['emission', 'electric', 'sustainable', 'brt'],
    'Awareness and Behaviour Change': ['awareness', 'safety', 'campaign', 'school'],
    'Data, Analytics and Advisory': ['data', 'survey', 'monitoring', 'analytics', 'corridor'],
  };
  const STOP = new Set(['and', 'the', 'for', 'with', 'how', 'what', 'when', 'why', 'who', 'into', 'from', 'that', 'this', 'are', 'our', 'your']);
  let evidenceFacts = [];
  try {
    // Primary source: the website's live evidence feed (rebuilt on every
    // site deploy). Bundled snapshot is only an offline fallback.
    let pool = [];
    try {
      const res = await fetch('https://atrseng.co.ke/project-evidence.json');
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.projects) && data.projects.length) pool = data.projects;
      }
    } catch (feedErr) { /* use snapshot below */ }
    if (!pool.length) {
      pool = JSON.parse(fs.readFileSync(new URL('../src/sanity/tools/projectEvidence.json', import.meta.url), 'utf-8'));
    }
    const svcTokens = SERVICE_TOKENS[bp.topic] || [];
    const otherTokens = `${bp.title} ${kwPhrase}`.toLowerCase().split(/[^a-z0-9]+/).filter((t, i, arr) => t.length > 2 && !STOP.has(t) && arr.indexOf(t) === i);
    const matched = pool.map((e) => {
      const hay = `${e.title} ${e.shortTitle} ${(e.filters || []).join(' ')} ${(e.tags || []).join(' ')} ${e.summary || ''} ${(e.scope || []).map((sc) => `${sc.title} ${sc.outcome}`).join(' ')} ${e.location || ''} ${e.country || ''} ${e.client || ''}`.toLowerCase();
      const svcHits = svcTokens.filter((t) => hay.includes(t)).length;
      const otherHits = otherTokens.filter((t) => hay.includes(t)).length;
      return { e, svcHits, score: svcHits * 2 + otherHits + (!e.keyPersonnel ? 1 : 0) + (e.featured ? 0.5 : 0) };
    }).filter((x) => x.svcHits >= 1 && x.score >= 4).sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.e);
    evidenceFacts = matched.map((e) => {
      const where = [e.location, e.period].filter(Boolean).join(', ');
      const outcome = (e.scope && e.scope[0] && e.scope[0].outcome) || e.summary || '';
      const lk = key();
      const text = e.keyPersonnel
        ? `On ${e.shortTitle} (${where}), ATRS key personnel contributed ${(e.role || 'technical expertise').replace(/\s+through ATRS key personnel/i, '').trim().toLowerCase()} for ${e.client || 'the client'}${e.leadConsultant ? `, within a team led by ${e.leadConsultant}` : ''}. ${outcome} See: `
        : `ATRS delivered ${e.shortTitle} for ${e.client || 'the client'} in ${where}. ${outcome} See: `;
      return bullet([span(text), span(e.shortTitle, [lk]), span('.')], [{ _key: lk, _type: 'link', href: e.url }]);
    });
    console.log(`Website project evidence matched: ${matched.map((m) => m.shortTitle).join(' | ') || 'none'}`);
  } catch (evErr) {
    console.log(`Website project evidence unavailable: ${evErr.message}`);
  }

  // Internet research (references + backlink prospects). Scrubbing finds
  // authoritative outbound references to cite and unlinked-mention backlink
  // prospects for human outreach; it cannot create backlinks by itself.
  // Disable with --no-research. Optional keys BRAVE_SEARCH_API_KEY /
  // BING_SEARCH_API_KEY upgrade search quality and region accuracy.
  let referenceBlocks = [];
  if (!process.argv.includes('--no-research')) {
    try {
      console.log(`------------------------------------------------------`);
      console.log(`Scrubbing the web for authoritative references & backlink prospects...`);
      const { findReferences, findBacklinkProspects } = await import('./lib/web-research.mjs');
      const research = await findReferences({
        phrases: [bp.keywords.primaryShortTail[0], ...(bp.keywords.longTail || []).slice(0, 2)],
        topic: bp.topic,
      });
      if (research.references.length) {
        referenceBlocks = [
          h2('Sources and Reference Register'),
          ...research.references.map((r) => {
            const lk = key();
            return bullet(
              [span(r.title, [lk]), span(` (${r.domain}, accessed ${r.verifiedAt})`)],
              [{ _key: lk, _type: 'link', href: r.url }]
            );
          }),
        ];
        console.log(`References chosen (${research.references.length}):`);
        research.references.forEach((r) => console.log(`   [${r.score}] ${r.title} -> ${r.url}`));
      } else {
        console.log(`No web references passed the authority/relevance gates; draft is created without a web register (add references in Studio, or supply a search API key).`);
      }
      const prospects = await findBacklinkProspects();
      if (prospects.length) {
        console.log(`Backlink prospects (${prospects.length}) — for human outreach, see research report:`);
        prospects.forEach((pr) => console.log(`   [${pr.type}] ${pr.url}`));
      } else {
        console.log(`Backlink prospects: none found this run.`);
      }
      fs.mkdirSync('research', { recursive: true });
      const stamp = new Date().toISOString().slice(0, 10);
      const report = {
        slug: bp.slug, generatedAt: new Date().toISOString(), topic: bp.topic,
        queries: research.queries, providers: research.providersUsed,
        references: research.references,
        candidatesConsidered: research.candidates.map((c) => ({ title: c.title, url: c.url, domain: c.domain, score: c.score, verified: c.verified, status: c.status })),
        backlinkProspects: prospects,
      };
      fs.writeFileSync(`research/${bp.slug}-references.json`, JSON.stringify(report, null, 2));
      const md = [
        `# Reference & Backlink Research: ${bp.title}`,
        ``,
        `Generated: ${stamp} | Topic: ${bp.topic} | Providers: ${research.providersUsed.join(', ') || 'none'}`,
        `Queries: ${research.queries.map((q) => `"${q}"`).join(' · ')}`,
        ``,
        `## References fed into the draft`,
        ...(research.references.length ? research.references.map((r) => `- [${r.title}](${r.url}) — ${r.domain}, verified live ${r.verifiedAt}`) : ['- None passed the gates; the draft uses its static register.']),
        ``,
        `## Backlink prospects (human outreach required)`,
        ...(prospects.length ? prospects.map((pr) => `- **${pr.type}**: [${pr.title}](${pr.url})\n  Action: ${pr.action}`) : ['- None found this run. Add BRAVE_SEARCH_API_KEY or BING_SEARCH_API_KEY for region-accurate search.']),
        ``,
        `## Candidates considered`,
        ...report.candidatesConsidered.map((c) => `- ${c.domain} — score ${c.score}, verified: ${c.verified} (${c.status}) ${c.url}`),
        ``,
      ].join('\n');
      fs.writeFileSync(`research/${bp.slug}-references.md`, md);
      console.log(`Research report written: research/${bp.slug}-references.md`);
    } catch (researchErr) {
      console.log(`Research skipped (draft continues without it): ${researchErr.message}`);
    }
  }

  const bodyBlocks = [
    h2('In Short'),
    p([span(inShortP1)]),
    p([span(inShortP2)]),
    ...bp.buildBody(),
    ...(evidenceFacts.length ? [h2('Verified Facts and Field Evidence'), ...evidenceFacts] : []),
    ...referenceBlocks,
    h2('Frequently Asked Questions'),
    ...faqSet.flatMap((f) => [h3(f.q), p([span(f.a)])]),
  ];

  // Computed quality gate (mirrors the Studio agent)
  const bodyText = bodyBlocks.map((b) => (b.children || []).map((c) => c.text || '').join(' ')).join('\n');
  const BANNED = ['—', '&mdash;', 'foundation', 'landscape', 'ever-evolving', "it's not just", "here's the thing"];
  const bannedFound = BANNED.filter((w) => bodyText.toLowerCase().includes(w.toLowerCase()));
  const linkCount = bodyBlocks.reduce((n, b) => n + (b.markDefs || []).filter((m) => m._type === 'link').length, 0);
  console.log(`------------------------------------------------------`);
  console.log(`Quality gate (computed):`);
  console.log(`   In Short opener: ${inShortWords} words (target 80-110) ${inShortWords >= 75 && inShortWords <= 120 ? 'PASS' : 'CHECK'}`);
  console.log(`   FAQ questions:   ${faqSet.length} (target 4)`);
  console.log(`   Internal links:  ${linkCount} (target 4+)`);
  console.log(`   Writing rules:   ${bannedFound.length ? 'FOUND BANNED: ' + bannedFound.join(', ') : 'clean (no em dashes / banned phrases)'}`);
  console.log(`   Publish log:     publish today; review in 90 days; judge on impressions first.`);

  // Never silently overwrite an existing draft (a human may have edited
  // it): preserve it and write the new generation alongside, date-suffixed.
  let documentId = `drafts.${bp.slug}`;
  try {
    const existing = await client.getDocument(documentId);
    if (existing) {
      documentId = `drafts.${bp.slug}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;
      console.log(`Existing draft preserved untouched; new generation saved as: ${documentId}`);
    }
  } catch { /* fall back to standard id */ }

  const articleUrl = `https://atrseng.co.ke/insights/${bp.slug}/`;

  const doc = {
    _id: documentId,
    _type: 'article',
    title: bp.title,
    slug: { _type: 'slug', current: bp.slug },
    date: new Date().toISOString().slice(0, 10),
    topic: bp.topic,
    serviceOffering: bp.topic,
    authorName: bp.authorName,
    excerpt: bp.excerpt,
    socialLinkedIn: `🚨 New Technical Publication from ATRS Engineering Consultants\n\n📌 ${bp.title}\n\nKey Engineering Takeaways:\n• Compliance with KeNHA, KURA & County guidelines.\n• HCM/SIDRA capacity modeling & auditable counts.\n• Real case study evidence from East African corridors.\n\nThe link is in the first comment.\n\n#TrafficEngineering #RoadSafety #TrafficImpactAssessment #ATRS #KenyaCivilEngineering`,
    socialWhatsApp: `*ATRS Technical Insight*: ${bp.title}\n\nRead full publication: ${articleUrl}\n(Calculate TIA trips free: https://atrseng.co.ke/tools/traffic-impact-assessment-calculator/)`,
    newsletterTeaser: `Subject: ATRS Technical Briefing: ${bp.title}\n\nWe have published a new technical guide covering ${bp.topic}.\n\nRead the full technical publication here: ${articleUrl}`,
    featured: false,
    body: bodyBlocks,
  };

  console.log(`Connecting to Sanity Content Lake (project: ${SANITY_PROJECT_ID}, dataset: ${SANITY_DATASET})...`);

  try {
    const res = await client.createOrReplace(doc);
    console.log(`\n✅ SUCCESS: Draft created in Sanity Content Lake!`);
    console.log(`Document ID:   ${res._id}`);
    console.log(`Publication:   ${res.title}`);
    console.log(`Status:        DRAFT (Saved for editorial review — not published live)`);
    console.log(`LinkedIn first comment (paste as first reply, link stays out of the post):`);
    console.log(`   Read the full publication: ${articleUrl}`);
    console.log(`\n------------------------------------------------------`);
    console.log(`👉 Open your Sanity Studio to review & publish:`);
    console.log(`   https://atrs.sanity.studio/structure/article;${encodeURIComponent(res._id)}`);
    console.log(`   (or visit: https://atrs.sanity.studio)`);
    console.log(`======================================================\n`);
  } catch (err) {
    console.error(`❌ Failed to push draft to Sanity:`, err.message);
  }
}

// Check CLI arguments
const chosen = process.argv[2] || 'petrol-station-tia';

if (chosen === '--analyze') {
  // Keyword + SERP + publication-type research for a proposed title.
  const { analyzeTopic } = await import('./lib/web-research.mjs');
  const title = process.argv[3] || '';
  const service = process.argv[4] || 'Traffic Impact Assessment';
  if (!title) { console.error('Usage: --analyze "Article title" "Service Discipline"'); process.exit(1); }
  console.log(`\nAnalysing: "${title}" (${service}) ...\n`);
  const a = await analyzeTopic({ title, service });
  console.log(`Primary keyword: ${a.primaryKeyword}`);
  console.log(`Alternatives: ${a.keywordSuggestions.map((k) => k.keyword).join(' | ')}`);
  console.log(`SERP type signal: ${a.suggestedPubType || 'none (use title-based detection)'}`);
  console.log(`\n${a.serpNote}`);
} else if (chosen === '--topics') {
  // Topic ideation from web research for a service discipline.
  const { findTopicSuggestions } = await import('./lib/web-research.mjs');
  const service = process.argv[3] || 'Traffic Impact Assessment';
  console.log(`\nResearching blog topics for: ${service} ...\n`);
  const suggestions = await findTopicSuggestions({ service, variant: Number(process.argv[4] || 0) || 0 });
  suggestions.forEach((sugg, i) => {
    console.log(`${i + 1}. ${sugg.topic}`);
    console.log(`   keyword: ${sugg.keyword} | intent: ${sugg.intent} | source: ${sugg.domain}`);
    console.log(`   angle: ${sugg.angle}`);
    console.log(`   ${sugg.sourceUrl}\n`);
  });
  if (!suggestions.length) console.log('No confident web suggestions this run (region-limited search; a BRAVE_SEARCH_API_KEY helps).');
  // Knowledge bank layer (always available, shuffled)
  try {
    const bankAll = JSON.parse(fs.readFileSync(new URL('../src/sanity/tools/topicBank.json', import.meta.url), 'utf-8'));
    const bank = (bankAll.topics && bankAll.topics[service]) || [];
    const shuffledBank = [...bank].sort(() => Math.random() - 0.5).slice(0, 10);
    if (shuffledBank.length) {
      console.log(`From the ATRS knowledge bank (${bank.length} banked for this service):`);
      shuffledBank.forEach((t, i) => console.log(` B${i + 1}. ${t.topic}\n     keyword: ${t.keyword} | intent: ${t.intent}`));
    }
  } catch { /* bank optional for CLI */ }
} else if (chosen === '--rewire') {
  // Outline a relatable article (structure only) before rewriting it fresh.
  const { researchContent } = await import('./lib/web-research.mjs');
  const out = await researchContent({ url: process.argv[3] || '' });
  for (const a of out.articles) {
    console.log(`\n${a.title} (${a.domain}, ~${a.wordCount} words)\n${a.sourceUrl}\n`);
    console.log('Structure:');
    a.headings.forEach((h) => console.log(`  ${'  '.repeat(h.level - 1)}H${h.level} ${h.text}`));
    console.log('\nQuestions they answer:');
    a.questions.forEach((q) => console.log(`  - ${q}`));
    console.log('\nClaims to verify (never copy):');
    a.claimsToVerify.forEach((c) => console.log(`  - ${c}`));
  }
} else {
  runAgent(chosen);
}
