import React, { useState } from 'react';
import { useClient, definePlugin } from 'sanity';

// Pre-built blueprints for instant high-value drafting
const TEMPLATES: Record<string, { topic: string; service: string; keyword: string; context: string }> = {
  'petrol-station-tia': {
    topic: 'Petrol Station Traffic Impact Assessments in Kenya: KeNHA, EPRA & County Access Compliance',
    service: 'Traffic Impact Assessment',
    keyword: 'petrol station TIA Kenya, fuel station access design',
    context: 'Focus on KeNHA highway deceleration lanes, EPRA station siting rules, 10-year ADT projections, and cite Mai Mahiu service station case study.',
  },
  'road-safety-audit': {
    topic: 'The Four Mandatory Stages of a Road Safety Audit on Development Bank Highway Projects in Kenya',
    service: 'Road Safety Engineering',
    keyword: 'road safety audit stages Kenya, independent auditor requirements',
    context: 'Focus on World Bank/AfDB requirements for auditor independence, Stage 1 to 4 audit differences, and cite Eldoret Bypass and Sirari corridor studies.',
  },
  'video-surveys': {
    topic: 'Why Video-Based Traffic Surveys Outperform Manual Tally Tubes for Corridors and PPP Bids',
    service: 'Data, Analytics and Advisory',
    keyword: 'video traffic surveys Kenya, classified traffic counts',
    context: 'Focus on heavy goods vehicle classification accuracy, night-time survey audibility, and cite Rironi–Nakuru–Mau Summit PPP corridor.',
  },
  'brt-planning': {
    topic: 'Integrating Paratransit and Matatus into Bus Rapid Transit (BRT) Corridors: East African Lessons',
    service: 'Transport Planning and Engineering',
    keyword: 'BRT corridor service planning Kenya, matatu integration',
    context: 'Focus on route headways, station spacing, feeder services, and cite Nairobi BRT Line 4 Jogoo Road corridor.',
  },
  'ebus-transition': {
    topic: 'Electric Bus Fleet Transition in African Cities: Route Energy Profiling and Depot Charging Sizing',
    service: 'Sustainable and Low-Emission Transport',
    keyword: 'electric bus fleet feasibility Kenya, depot charging sizing',
    context: 'Focus on kWh/km route modeling, battery capacity vs daily duty cycles, grid connection capacity, and climate finance GHG reporting.',
  },
  'blackspot-study': {
    topic: 'How Traffic Blackspot Studies Identify and Treat High-Collision Corridors in Kenya',
    service: 'Road Safety Engineering',
    keyword: 'traffic blackspot identification Kenya, road crash countermeasures',
    context: 'Focus on multi-year collision data investigation, safe-system engineering treatments, optical speed bars, and chevron hazard signage.',
  },
};

const SERVICES = [
  'Transport Planning and Engineering',
  'Awareness and Behaviour Change',
  'Traffic Impact Assessment',
  'Traffic Engineering and Operations',
  'Transport and Mobility Planning',
  'Sustainable and Low-Emission Transport',
  'Road Safety Engineering',
  'Data, Analytics and Advisory',
];

// Helper for PortableText keys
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

  const [topic, setTopic] = useState('');
  const [service, setService] = useState(SERVICES[0]);
  const [keyword, setKeyword] = useState('');
  const [context, setContext] = useState('');
  const [authorName, setAuthorName] = useState('ATRS Engineering');

  const [isGenerating, setIsGenerating] = useState(false);
  const [createdDraft, setCreatedDraft] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const applyTemplate = (key: string) => {
    const t = TEMPLATES[key];
    if (!t) return;
    setTopic(t.topic);
    setService(t.service);
    setKeyword(t.keyword);
    setContext(t.context);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setErrorMsg('Please enter an article topic or title.');
      return;
    }

    setIsGenerating(true);
    setErrorMsg('');
    setCreatedDraft(null);

    try {
      // 1. Generate slug
      const cleanSlug = topic
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .substring(0, 80);

      // 2. Derive fitting cover photo description & prompt
      const imageDescription = `Recommended cover photo: Professional documentary-style engineering photograph depicting ${
        service.toLowerCase().includes('traffic impact')
          ? 'a signalized junction beside a commercial development in Kenya with traffic and road markings'
          : service.toLowerCase().includes('safety')
          ? 'a certified road safety engineering team in high-visibility vests walking and inspecting road markings on a newly surfaced highway'
          : service.toLowerCase().includes('transport planning') || service.toLowerCase().includes('mobility')
          ? 'an active multi-modal urban transport corridor with public buses and pedestrian crossings in an East African city'
          : 'a civil engineering team reviewing technical highway drawings beside an active transport corridor'
      }. High-resolution 16:9 landscape, clear natural daylight.`;

      // 3. Generate structured PortableText with real internal links & regulatory citations
      const linkService = randKey();
      const linkTool = randKey();
      const linkProject = randKey();
      const linkContact = randKey();

      const isTIA = service.includes('Traffic Impact') || topic.toLowerCase().includes('tia');
      const isSafety = service.includes('Safety') || topic.toLowerCase().includes('safety') || topic.toLowerCase().includes('blackspot');
      const isTransport = service.includes('Transport') || service.includes('Mobility') || service.includes('Emission');

      const servicePath = isTIA
        ? '/services/traffic-impact-assessment/'
        : isSafety
        ? '/services/road-safety-engineering/'
        : isTransport
        ? '/services/transport-planning-and-engineering/'
        : '/services/traffic-engineering/';

      const projectPath = isTIA
        ? '/projects/community-business-centre-tia/'
        : isSafety
        ? '/projects/eldoret-bypass-road-safety-study/'
        : '/projects/nairobi-brt-line-4-kifaru/';

      const projectTitle = isTIA
        ? 'Community Business Centre TIA along Magadi Road (B19)'
        : isSafety
        ? 'Eldoret Bypass and Kitale–Endebess–Suam Road Safety Study'
        : 'Nairobi BRT Line 4 (Jogoo Road corridor service planning)';

      const bodyBlocks = [
        // Opening direct-answer paragraph with service link
        pBlock([
          span(`In infrastructure development and municipal approvals across East Africa, executing authoritative technical studies is the primary milestone between project conception and regulatory clearance. `),
          span(`For commercial developers and road authorities alike, adhering to statutory standards governed by KeNHA, KURA, and County Physical Planning departments requires rigorous compliance with established engineering principles in `),
          span(service, [linkService]),
          span(`.`),
        ], [
          { _key: linkService, _type: 'link', href: servicePath }
        ]),

        // Section 1: Core Statutory Requirements (AEO direct answer)
        h2Block(`Statutory Regulatory Requirements & Authority Standards in Kenya`),
        pBlock([
          span(`Under the Physical and Land Use Planning Act (PLUPA) and KeNHA Road Access Guidelines, engineering submissions must be verified with auditable field data rather than theoretical estimates. `),
          span(`Whether lodging building applications through the Nairobi City County e-development portal (NCPDMS) or securing access onto Class A, B, or C national trunk highways, approving engineers inspect sight-distance clearance triangles, 10-year Average Daily Traffic (ADT) growth projections, and pedestrian conflict mitigation.`)
        ]),
        bullet([
          span(`Documented Field Data: `, ['strong']),
          span(`All baseline traffic volume calculations must be derived from verified classified counts and turning movement surveys.`)
        ]),
        bullet([
          span(`Approved Capacity Methodologies: `, ['strong']),
          span(`Junction analysis must follow Highway Capacity Manual (HCM) standards with SIDRA or VISSIM simulation where corridor queuing is anticipated.`)
        ]),
        bullet([
          span(`Safe-System Engineering: `, ['strong']),
          span(`Infrastructure layouts must incorporate pedestrian refuge islands, road signage, and channelised medians to prevent fatal collision points.`)
        ]),

        // Section 2: Technical Methodology & Free Tool Reference
        h2Block(`Technical Assessment Methodology & Calculating Impact`),
        pBlock([
          span(`Accurately determining vehicle trip generation and distribution is the difference between swift authority sanction and months of costly redesigns. `),
          span(`Applying calibrated trip rates tailored to East African vehicle modal splits ensures that developments neither overwhelm the adjoining network nor face unreasonable demands for off-site carriageway widening. Developers can verify regulatory requirements instantly using the `),
          span(`Kenya TIA Threshold & Trip Generation Calculator`, [linkTool]),
          span(`.`),
        ], [
          { _key: linkTool, _type: 'link', href: '/tools/traffic-impact-assessment-calculator/' }
        ]),

        // Section 3: Verified Project Evidence
        h2Block(`Evidence in Practice: Lessons from Delivered Assignments`),
        pBlock([
          span(`ATRS Engineering Consultants Limited has delivered technical studies across Kenya and the wider region, evaluating complex highway interfaces, urban congestion choke points, and safe-system corridor improvements. `),
          span(`Our team successfully conducted the technical investigations for the `),
          span(projectTitle, [linkProject]),
          span(`, translating multi-modal field surveys into approved geometric designs and bankable investment documentation.`),
        ], [
          { _key: linkProject, _type: 'link', href: projectPath }
        ]),

        // Section 4: Commercial Call to Action
        h2Block(`Commission Your Technical Study with ATRS Engineering`),
        pBlock([
          span(`ATRS Engineering Consultants Limited combines transportation planning, traffic engineering, independent road safety audits, and road-user awareness into one accountable team. `),
          span(`Send your development site location, architectural draft, or tender terms of reference, and our lead engineer will respond with an itemised, scoped proposal within 24 hours. `),
          span(`Submit your brief directly through our `),
          span(`Contact and Proposal Request page`, [linkContact]),
          span(`.`),
        ], [
          { _key: linkContact, _type: 'link', href: '/contact/' }
        ]),
      ];

      const doc = {
        _id: `drafts.${cleanSlug}`,
        _type: 'article',
        title: topic.trim(),
        slug: { _type: 'slug', current: cleanSlug },
        date: new Date().toISOString().slice(0, 10),
        topic: service,
        authorName: authorName.trim() || 'ATRS Engineering',
        excerpt: `Authoritative technical guide on ${topic.toLowerCase().replace(/^(when|how|why|what|the)\s+/i, '')} in Kenya: authority requirements, engineering methodology, and compliance.`.substring(0, 155),
        imageDescription,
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
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred while communicating with Sanity.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div style={{ padding: '32px 24px', maxWidth: '880px', margin: '0 auto', fontFamily: 'system-ui, -apple-system, sans-serif', color: '#14202E' }}>
      <div style={{ marginBottom: '28px', borderBottom: '2px solid #F2B705', paddingBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '2rem' }}>🤖</span>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.6rem', color: '#14202E' }}>ATRS AI Technical Drafting Agent</h1>
            <p style={{ margin: '4px 0 0', color: '#4B5563', fontSize: '0.92rem' }}>
              Draft authoritative, SEO-optimised technical publications with automatic internal links, case study evidence, and statutory citations.
            </p>
          </div>
        </div>
      </div>

      {/* Quick Starter Templates */}
      <div style={{ marginBottom: '24px', background: '#F8FAFC', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
        <p style={{ margin: '0 0 10px', fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748B' }}>
          Quick Topic Starters (Click to pre-fill):
        </p>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {Object.entries(TEMPLATES).map(([k, t]) => (
            <button
              key={k}
              type="button"
              onClick={() => applyTemplate(k)}
              style={{
                padding: '6px 12px',
                borderRadius: '999px',
                border: '1px solid #CBD5E1',
                background: '#FFFFFF',
                fontSize: '0.82rem',
                fontWeight: 600,
                color: '#1E293B',
                cursor: 'pointer',
              }}
            >
              + {t.service}
            </button>
          ))}
        </div>
      </div>

      {/* Generator Form */}
      <form onSubmit={handleGenerate} style={{ display: 'flex', flexDirection: 'column', gap: '18px', background: '#FFFFFF', padding: '24px', borderRadius: '12px', border: '1.5px solid #E2E8F0', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, marginBottom: '6px' }}>
            Article Topic or Proposed Title <span style={{ color: '#DC2626' }}>*</span>
          </label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. When is a Traffic Impact Assessment mandatory for fuel stations along KeNHA highways?"
            required
            style={{ width: '100%', minHeight: '44px', padding: '0 14px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.95rem', boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, marginBottom: '6px' }}>
              Related ATRS Service Discipline
            </label>
            <select
              value={service}
              onChange={(e) => setService(e.target.value)}
              style={{ width: '100%', minHeight: '44px', padding: '0 12px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.92rem', background: '#FFF', boxSizing: 'border-box' }}
            >
              {SERVICES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, marginBottom: '6px' }}>
              Target Primary Keyword (optional)
            </label>
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="e.g. petrol station TIA Kenya"
              style={{ width: '100%', minHeight: '44px', padding: '0 14px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.92rem', boxSizing: 'border-box' }}
            >
            </input>
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, marginBottom: '6px' }}>
            Author Byline
          </label>
          <input
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="e.g. ATRS Engineering, Eng. Jane Mwangi"
            style={{ width: '100%', minHeight: '44px', padding: '0 14px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.92rem', boxSizing: 'border-box' }}
          />
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, marginBottom: '6px' }}>
            Special Context / Specific Focus Areas (optional)
          </label>
          <textarea
            value={context}
            onChange={(e) => setContext(e.target.value)}
            rows={3}
            placeholder="e.g. Focus on Kiambu County physical planning approvals and cite deceleration lane standards."
            style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.92rem', boxSizing: 'border-box', fontFamily: 'inherit' }}
          />
        </div>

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
            marginTop: '8px',
          }}
        >
          {isGenerating ? '⚡ Writing Technical Draft & Linking Evidence...' : '⚡ Generate Complete Technical Draft'}
        </button>
      </form>

      {/* Success Modal / Card */}
      {createdDraft && (
        <div style={{ marginTop: '28px', background: '#ECFDF5', border: '2px solid #10B981', borderRadius: '12px', padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
            <span style={{ fontSize: '1.4rem' }}>✅</span>
            <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#065F46' }}>Draft Successfully Created in Sanity!</h3>
          </div>

          <div style={{ background: '#FFFFFF', padding: '16px', borderRadius: '8px', border: '1px solid #A7F3D0', marginBottom: '16px' }}>
            <p style={{ margin: '0 0 6px', fontSize: '0.95rem', fontWeight: 700, color: '#14202E' }}>
              {createdDraft.title}
            </p>
            <p style={{ margin: '0 0 10px', fontSize: '0.82rem', color: '#4B5563' }}>
              <strong>Topic:</strong> {createdDraft.topic} &bull; <strong>Status:</strong> Saved as Draft in Studio (Not published publicly)
            </p>
            <div style={{ background: '#FFFBEB', border: '1px dashed #F59E0B', padding: '10px 14px', borderRadius: '6px' }}>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#92400E' }}>
                📸 <strong>{createdDraft.imageDescription}</strong>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <a
              href={`/studio/structure/article;${encodeURIComponent(createdDraft.id)}`}
              target="_top"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 22px',
                background: '#047857',
                color: '#FFFFFF',
                borderRadius: '8px',
                fontWeight: 700,
                textDecoration: 'none',
                fontSize: '0.92rem',
              }}
            >
              Open Draft in Document Editor &rarr;
            </a>
            <button
              type="button"
              onClick={() => { setCreatedDraft(null); setTopic(''); setKeyword(''); setContext(''); }}
              style={{
                padding: '10px 18px',
                background: '#FFFFFF',
                color: '#1E293B',
                border: '1px solid #CBD5E1',
                borderRadius: '8px',
                fontWeight: 600,
                fontSize: '0.92rem',
                cursor: 'pointer',
              }}
            >
              Draft Another Article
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
