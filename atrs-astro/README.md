# ATRS Engineering — Astro + Keystatic

Production codebase for atrseng.co.ke. Astro 4 (hybrid output, Node adapter) with Keystatic CMS.

## Commands
- `npm install`
- `npm run dev` — dev server at :4321, **CMS admin at /keystatic**
- `npm run build` — builds static pages + server entry (dist/)
- `node dist/server/entry.mjs` — run the built site

## Editing content (no developer needed)
Open **/keystatic** in the dev server (or deploy with GitHub storage for hosted editing):
- **Projects** — all 8 case studies: facts, tags, filters, scope items, images, key-personnel flag, homepage-featured flag, sort order, description.
- **Insights** — articles: title, date, topic, excerpt, image, markdown body.
Changes write to `src/content/*` as version-controlled files.

## Structure
- `src/layouts/Base.astro` — shared head/SEO + header/conversion band/footer chrome
- `src/html/*.html` — static page bodies ported from the approved prototype (edit directly)
- `src/pages/projects/`, `src/pages/insights/` — collection-driven templates
- `src/content/` — Keystatic-managed content
- `public/assets/` — styles.css, site.js (forms post to Supabase), images, fonts
- `src/pages/sitemap.xml.ts` — generated sitemap

## Deploy
Any Node host (Cloudflare/Netlify/VPS). For purely-static hosting, switch Keystatic to GitHub storage
and keep /keystatic off the public build, or deploy the Node server as-is.

## Backend
Forms post to Supabase project `ulufugwhojiuqcgemkpf` (tables: newsletter_subscribers,
capability_requests, proposal_requests — anon INSERT-only). Email function in repo root `../supabase/`.
