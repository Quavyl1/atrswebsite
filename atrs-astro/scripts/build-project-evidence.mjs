// scripts/build-project-evidence.mjs
// Builds src/sanity/tools/projectEvidence.json from the website's own
// project portfolio (src/content/projects/*.mdoc), so the AI Drafting Agent
// can cite verified facts from delivered project evidence instead of
// waiting for staff to type facts or (worse) inventing them.
//
// Honesty rule baked into the data: keyPersonnel=true projects are
// experience delivered through ATRS key personnel in previous roles, NOT
// direct ATRS contracts. The agent phrases those facts accordingly.
//
// Run after adding or editing a project:
//   node scripts/build-project-evidence.mjs
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const PROJECTS_DIR = path.resolve('./src/content/projects');
const OUT_FILE = path.resolve('./src/sanity/tools/projectEvidence.json');

const files = fs.readdirSync(PROJECTS_DIR).filter((f) => f.endsWith('.mdoc') || f.endsWith('.md'));

const evidence = files.map((file) => {
  const raw = fs.readFileSync(path.join(PROJECTS_DIR, file), 'utf-8');
  const match = raw.match(/^---\n([\s\S]*?)\n---/);
  if (!match) throw new Error(`No frontmatter found in ${file}`);
  const fm = yaml.load(match[1]);
  const slug = file.replace(/\.mdoc$|\.md$/, '');
  return {
    slug,
    url: `/projects/${slug}/`,
    title: fm.heading || fm.title || slug,
    shortTitle: fm.title || fm.heading || slug,
    client: fm.client || null,
    leadConsultant: fm.leadConsultant || null,
    role: fm.role || null,
    period: fm.period || null,
    location: fm.location || null,
    country: fm.country || null,
    keyPersonnel: Boolean(fm.keyPersonnel),
    featured: Boolean(fm.featured),
    order: typeof fm.order === 'number' ? fm.order : 99,
    filters: Array.isArray(fm.filters) ? fm.filters : [],
    tags: Array.isArray(fm.tags) ? fm.tags : [],
    summary: (fm.summary || '').trim(),
    scope: Array.isArray(fm.scope)
      ? fm.scope.filter((s) => s && (s.title || s.outcome)).map((s) => ({ title: s.title || '', outcome: (s.outcome || '').trim() }))
      : [],
  };
}).sort((a, b) => a.order - b.order);

fs.writeFileSync(OUT_FILE, JSON.stringify(evidence, null, 2) + '\n');
console.log(`Wrote ${evidence.length} project evidence records to ${path.relative(process.cwd(), OUT_FILE)}`);
for (const e of evidence) {
  console.log(` - ${e.slug} (${e.keyPersonnel ? 'key personnel' : 'direct'}, client: ${e.client || 'n/a'})`);
}
