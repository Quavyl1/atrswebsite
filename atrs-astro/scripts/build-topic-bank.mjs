// scripts/build-topic-bank.mjs
// Builds src/sanity/tools/topicBank.json: the drafting agent's built-in
// knowledge bank of blog topics, so topic suggestions never depend solely
// on what live web research can scrape. Three layers are merged in the
// Studio at runtime: (1) today's news pitches, (2) this bank (shuffled on
// every request), (3) live web research. The bank itself combines a
// curated evergreen list per discipline with case-study topics derived
// from the website's own project portfolio (projectEvidence.json).
//
// Add topics by editing CURATED below, then:  npm run topics
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('./src/sanity/tools/topicBank.json');
const EVIDENCE = path.resolve('./src/sanity/tools/projectEvidence.json');
const I = 'Informational (reader wants to learn)';
const C = 'Commercial investigation (comparing / commissioning)';
const T = 'Transactional (ready to brief a consultant)';

// [topic, keyword, intent]
const CURATED = {
  'Transport Planning and Engineering': [
    ['How transport planning studies shape new road projects in Kenya', 'transport planning study Kenya', I],
    ['What a corridor transport study includes, step by step', 'corridor transport study process', I],
    ['Transport master plans for fast-growing Kenyan towns: a practical guide', 'transport master plan Kenya towns', I],
    ['How demand forecasting works in transport planning', 'transport demand forecasting methods', I],
    ['Integrating land use and transport planning in new developments', 'land use transport planning integration', I],
    ['What county governments need before commissioning a transport study', 'county transport study requirements Kenya', C],
    ['Freight and passenger movement: planning for both on shared corridors', 'freight passenger corridor planning', I],
    ['How to scope a transport planning assignment: a terms of reference checklist', 'transport study terms of reference checklist', C],
    ['Multi-modal transport hubs: planning principles for Kenyan cities', 'multi-modal transport hub planning Kenya', I],
    ['Transport planning for special economic zones and industrial parks', 'transport planning industrial parks Kenya', I],
    ['Reading a transport study as a decision-maker: what to check first', 'how to review a transport study', I],
    ['How PPP road projects use transport studies to reach financial close', 'PPP road transport study bankability', I],
    ['Traffic and transport assessments inside county spatial plans', 'county spatial plan transport assessment', I],
    ['Lessons from regional corridor planning across East Africa', 'East Africa corridor transport planning', I],
  ],
  'Awareness and Behaviour Change': [
    ['Designing a road safety awareness campaign that actually changes behaviour', 'road safety awareness campaign design', I],
    ['School zone safety: combining education, enforcement and engineering', 'school zone road safety programme', I],
    ['Why speeding persists on Kenyan highways, and what actually changes it', 'speeding behaviour change Kenya highways', I],
    ['Measuring whether a safety campaign worked', 'road safety campaign evaluation methods', I],
    ['Community engagement for safer trading-centre road sections', 'community road safety engagement', I],
    ['Working with matatu SACCOs on driver behaviour', 'matatu driver behaviour training', I],
    ['Boda boda rider safety: training and awareness approaches that work', 'boda boda rider safety training Kenya', I],
    ['Pedestrian safety campaigns for market and school corridors', 'pedestrian safety campaign design', I],
    ['Using crash data to target awareness campaigns where they matter', 'crash data targeted safety campaigns', I],
    ['Road safety clubs in schools: how to set one up', 'school road safety clubs Kenya', I],
    ['What makes drivers slow down near schools and markets', 'speed reduction driver behaviour schools markets', I],
    ['Partnering with counties on road safety weeks', 'county road safety week campaign', C],
  ],
  'Traffic Impact Assessment': [
    ['When does a development need a traffic impact assessment in Kenya?', 'when is a TIA required in Kenya', I],
    ['Traffic impact assessments for petrol stations on highway corridors', 'petrol station TIA Kenya', C],
    ['How much does a traffic impact assessment cost in Kenya?', 'traffic impact assessment cost Kenya', C],
    ['KeNHA access approval: putting your development access onto a trunk road', 'KeNHA access approval process', C],
    ['Trip generation explained: how consultants estimate your development traffic', 'trip generation rates development Kenya', I],
    ['Access design mistakes that delay development approvals', 'development access design mistakes approvals', I],
    ['Traffic impact assessments for schools: drop-off and pick-up traffic', 'school traffic impact assessment', C],
    ['Traffic assessments for hospitals and health facilities', 'hospital traffic impact assessment', C],
    ['Residential estate TIAs: what county reviewers ask for', 'residential development TIA Kenya county', C],
    ['Shopping centre traffic studies: parking, access and peak hours', 'shopping centre traffic study Kenya', C],
    ['How long does a traffic impact assessment take from survey to approval?', 'how long does a TIA take', C],
    ['What reviewers check in a TIA report, and why reports get rejected', 'TIA report review rejection reasons', I],
    ['Sight distances and deceleration lanes for service stations, explained', 'service station access sight distance standards', I],
    ['Before you commission a TIA: run the free threshold and trip calculator first', 'TIA threshold calculator Kenya', T],
  ],
  'Traffic Engineering and Operations': [
    ['Video traffic counts vs manual counts: accuracy, auditability and cost', 'video vs manual traffic counts', I],
    ['How turning movement counts are done, and exactly what you receive', 'turning movement count survey', I],
    ['Junction capacity analysis in plain language: HCM, SIDRA and VISSIM', 'junction capacity analysis SIDRA HCM', I],
    ['Designing safer junctions where minor roads meet high-speed highways', 'junction design safety high speed roads', I],
    ['Traffic signal timing: how engineers decide green times', 'traffic signal timing design', I],
    ['How speed surveys inform safer road design', 'speed survey road design', I],
    ['Axle load surveys and ESALs: what truck traffic does to a road', 'axle load survey ESAL analysis', I],
    ['Origin-destination surveys: finding out where trips really go', 'origin destination survey methods transport', I],
    ['Parking surveys for town centres and new developments', 'parking survey methodology', I],
    ['Managing traffic safely through road construction work zones', 'construction traffic management plan Kenya', I],
    ['Queues and delays: how to read a junction capacity report', 'queue length delay capacity analysis', I],
    ['Classified traffic counts: vehicle classes explained', 'classified traffic count vehicle classes', I],
    ['Counting pedestrians and cyclists: designing for people, not just cars', 'pedestrian cyclist counts NMT data', I],
    ['Journey time surveys using GPS floating cars', 'journey time survey floating car method', I],
  ],
  'Transport and Mobility Planning': [
    ['Planning a BRT corridor: the feasibility steps in order', 'BRT corridor feasibility steps', I],
    ['Sustainable Urban Mobility Plans (SUMP) for Kenyan municipalities', 'sustainable urban mobility plan Kenya', I],
    ['How BRT ridership forecasts are built', 'BRT ridership demand forecast', I],
    ['Integrating matatus into formal public transport planning', 'matatu integration public transport Kenya', I],
    ['Bus priority measures that fall short of full BRT but still work', 'bus priority measures cities', I],
    ['Station area planning: land use around BRT stations', 'BRT station area planning', I],
    ['Public transport service planning: routes, frequencies and fleets', 'public transport service planning basics', I],
    ['What makes BRT projects bankable', 'BRT project bankability financing', I],
    ['First and last mile: walking and cycling access to public transport', 'first last mile access public transport', I],
    ['Mobility planning for fast-growing secondary cities in East Africa', 'mobility planning secondary cities Africa', I],
    ['Fare integration across competing transport operators', 'integrated fare system public transport', I],
    ['How cities phase a BRT network over time', 'BRT network phasing strategy', I],
    ['Gender and inclusion in urban mobility planning', 'gender inclusive urban mobility planning', I],
    ['The data a city needs before reforming public transport', 'public transport planning data requirements', C],
  ],
  'Sustainable and Low-Emission Transport': [
    ['Electric bus feasibility: duty cycles, range and depot charging', 'electric bus feasibility study', I],
    ['Counting transport emissions: greenhouse gas inventories for cities', 'transport GHG emissions inventory city', I],
    ['Electric mobility policy in Kenya: where it is heading', 'Kenya electric mobility policy', I],
    ['Planning charging infrastructure for electric vehicle fleets', 'EV fleet charging infrastructure planning', C],
    ['How transport projects qualify for climate finance', 'transport climate finance eligibility', I],
    ['Diesel to electric: total cost of ownership for bus fleets', 'electric bus total cost of ownership', I],
    ['Could low emission zones work in African cities?', 'low emission zones African cities', I],
    ['Walking and cycling as climate policy: the NMT investment case', 'NMT investment climate benefits', I],
    ['Cleaner matatus: electrification pathways for informal fleets', 'informal transport electrification matatu', I],
    ['Measuring the air quality benefits of a transport project', 'transport air quality benefits assessment', I],
    ['Solar and off-grid charging for transport depots', 'solar EV charging depots', I],
    ['What a transport emissions baseline study includes', 'transport emissions baseline study', C],
  ],
  'Road Safety Engineering': [
    ['The stages of a road safety audit, explained stage by stage', 'road safety audit stages', I],
    ['Blackspot studies: finding and treating the locations where people die', 'blackspot study Kenya roads', I],
    ['How much does a road safety audit cost, and who pays for it?', 'road safety audit cost', C],
    ['Safe system design: what forgiving roads really means', 'safe system road design principles', I],
    ['Speed management on highway sections through trading centres', 'speed management trading centres roads', I],
    ['Choosing the right pedestrian crossing for the road', 'pedestrian crossing types selection', I],
    ['School zone safety design: an engineer checklist', 'school zone safety design checklist', I],
    ['Why development banks require independent road safety audits', 'development bank road safety audit requirements', I],
    ['Road crash data in Kenya: sources, gaps and honest workarounds', 'road crash data Kenya sources', I],
    ['Treating hazardous curves: signs, markings, geometry and speed', 'hazardous curve treatment road safety', I],
    ['Roadside hazards: barriers, poles and clear zones explained', 'roadside hazard management safety barriers', I],
    ['Night driving safety: lighting, delineation and reflectivity', 'road lighting night time safety', I],
    ['Pre-opening safety inspections: what auditors look for', 'pre-opening road safety inspection', I],
    ['From audit findings to fixes: how the designer response process works', 'road safety audit designer response process', I],
  ],
  'Data, Analytics and Advisory': [
    ['The transport data to collect before making an investment decision', 'transport data collection investment decisions', I],
    ['HDM-4 explained: modelling road deterioration and maintenance budgets', 'HDM-4 road maintenance modelling', I],
    ['Cost-benefit analysis for road projects, in plain language', 'road project cost benefit analysis CBA', I],
    ['How traffic data quality makes or breaks project bankability', 'traffic data quality project appraisal', I],
    ['Setting up a corridor performance monitoring system', 'corridor performance monitoring transport', C],
    ['Traffic dashboards for road authorities: the KPIs that matter', 'road authority traffic dashboard KPIs', I],
    ['Survey design: count durations and sample sizes that stand up to review', 'traffic survey design sample size duration', I],
    ['Using mobile network and GPS data in transport planning', 'mobile GPS data transport planning', I],
    ['Economic appraisal terms decoded: NPV, EIRR and benefit-cost ratio', 'NPV EIRR BCR transport appraisal explained', I],
    ['Before-and-after studies: proving a road treatment actually worked', 'before after study road safety evaluation', I],
    ['Data audits: stress-testing traffic numbers before you rely on them', 'traffic data audit verification', C],
    ['Building the transport evidence base inside a county development plan', 'county development plan transport data CIDP', I],
  ],
};

const SERVICE_FOR_PROJECT = [
  [/tia|traffic impact/i, 'Traffic Impact Assessment'],
  [/safety|blackspot/i, 'Road Safety Engineering'],
  [/brt|mobility/i, 'Transport and Mobility Planning'],
];

function deriveProjectTopics() {
  let projects = [];
  try { projects = JSON.parse(fs.readFileSync(EVIDENCE, 'utf-8')); } catch { projects = []; }
  const byService = {};
  for (const proj of projects) {
    const hay = `${proj.title} ${(proj.filters || []).join(' ')} ${(proj.tags || []).join(' ')}`;
    const hit = SERVICE_FOR_PROJECT.find(([re]) => re.test(hay));
    const service = hit ? hit[1] : 'Transport Planning and Engineering';
    const firstScope = (proj.scope && proj.scope[0] && proj.scope[0].title) || 'the technical workstream';
    const topic = proj.keyPersonnel
      ? `Inside ${proj.shortTitle}: corridor lessons from a major East African programme`
      : `Case study: how ${proj.shortTitle} was studied, approved and delivered`;
    const entry = {
      topic,
      keyword: `${proj.shortTitle.toLowerCase()} case study`,
      intent: I,
      source: 'project-evidence',
      sourceTitle: proj.shortTitle,
      sourceUrl: `https://atrseng.co.ke${proj.url}`,
      domain: 'ATRS project portfolio',
      angle: `Case-study rewire from our own project page (${proj.client || 'client'}${proj.location ? `, ${proj.location}` : ''}). Verified facts only: ${firstScope.charAt(0).toLowerCase() + firstScope.slice(1)} and the decisions the study supported.`,
    };
    (byService[service] = byService[service] || []).push(entry);
  }
  return byService;
}

const derived = deriveProjectTopics();
const bank = {};
let curatedCount = 0;
let derivedCount = 0;
for (const [service, list] of Object.entries(CURATED)) {
  bank[service] = list.map(([topic, keyword, intent]) => ({
    topic,
    keyword,
    intent,
    source: 'knowledge-bank',
    sourceTitle: 'ATRS Knowledge Bank',
    domain: 'ATRS Knowledge Bank',
    angle: 'Evergreen topic from the ATRS knowledge bank. Research the live SERP at generate time, answer first, and cite ATRS project evidence.',
  }));
  curatedCount += list.length;
}
for (const [service, list] of Object.entries(derived)) {
  bank[service] = [...(bank[service] || []), ...list];
  derivedCount += list.length;
}

fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), counts: { curated: curatedCount, projectDerived: derivedCount }, topics: bank }, null, 2) + '\n');
console.log(`Topic bank written: ${curatedCount} curated + ${derivedCount} project-derived topics across ${Object.keys(bank).length} services`);
for (const [service, list] of Object.entries(bank)) console.log(` - ${service}: ${list.length}`);
