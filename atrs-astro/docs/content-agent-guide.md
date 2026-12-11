# ATRS Content Drafting Agent: How It Works

The AI Drafting Agent in Sanity Studio (and the CLI twin in
`scripts/atrs-content-agent.mjs`) follows an intent-first drafting method
adapted from `uploads/content-drafting-agent-super-prompt.md` for a transport
consultancy. The agent only ever creates **drafts**. A human reviews and
publishes. It never invents facts, prices, authors or results.

## Inputs the agent asks for (and why)

| Input | Why it matters |
|---|---|
| Topic / proposed title | Becomes the H1 variation and the slug |
| Service discipline | Maps the article to a service ("money") page for internal links |
| Primary keyword | Drives the SEO title, anchors and intent check |
| Search intent | Informational vs commercial vs transactional framing |
| Real author byline | Required. The method needs a named human; the agent refuses to run without one |
| Top Google results (SERP notes) | The agent cannot browse. Paste what the top 10 looks like and what the top 3 lack |
| Verified facts (one per line, optional) | Supplementary proof. The draft's main proof is automatic: the agent cites matched projects from the website portfolio (see below). Anything still missing is flagged `[VERIFY]`, never filled in by guessing |
| Special context | Corridors, counties, client instructions, pasted into the draft for the editor |

## What every draft contains

1. **In Short** opener: two paragraphs, 80–110 words. Paragraph one stands
   alone so AI assistants can quote it.
2. **Statutory and Authority Framework** with the exact-keyword anchor
   linking to the matching service page.
3. **Standards at a Glance**: checkable rows (trigger, baseline data,
   method, approving authority, deliverable).
4. **Engineering Analysis** with the calculator or guides link.
5. **Verified Facts and Field Evidence**: facts auto-cited from the website
   project portfolio, each linked to its project page, plus any facts you
   supplied (labelled "Author supplied"). If nothing matches and you supply
   nothing, an explicit `[VERIFY]` placeholder appears instead.
6. **Delivered Project Evidence** linking to a real ATRS project page.
7. **Practical Recommendations** and a contact CTA.
8. **Frequently Asked Questions**: four questions, 2–3 sentence answers.
9. **Sources and Reference Register** (KeNHA, PLUPA, NTSA, HCM, World Bank/AfDB).

Internal links: four distinct anchors, never the same anchor to two URLs.

## Where the verified facts come from

The website publishes a live evidence feed at
`atrseng.co.ke/project-evidence.json`, regenerated from the portfolio
(`src/content/projects`) on every site build: client, location, period,
scope outcomes and the delivery basis for every project. On every run the
agent fetches that feed, scores the evidence against the draft's service
discipline, topic and keyword, and cites the best three matches in the
Verified Facts section, each with a link to its project page. The form
shows a live preview of what will be cited before you generate. Projects
managed in Sanity are merged in live as well.

This is fully self-sustaining: add or edit a project page, let the site
deploy as usual, and the next draft the agent writes can already cite it.
No evidence script to run and no Studio redeploy. A bundled snapshot
(`src/sanity/tools/projectEvidence.json`, refreshed with `npm run evidence`)
is used only if the feed cannot be reached.

Honesty rule: projects flagged `keyPersonnel` are experience of ATRS key
personnel in previous roles, and the agent phrases them that way ("ATRS key
personnel contributed… within a team led by…"). Only direct contracts are
written as "ATRS delivered…".

## The quality gate (computed, not fixed)

Every run scores the actual draft out of 80 across ten checks: no existing
published page owns the slug (update instead of duplicating), title rule
(keyword first, colon, one promise, ~58 chars, no year on service guides),
In Short word count, FAQ count, internal links, verified proof present,
SERP check recorded, writing-rules scan (no em dashes; banned filler:
"foundation", "landscape", "ever-evolving", "it's not just…", "here's the
thing"), meta description under 160 characters, real named author.
Failed checks show in red in the Studio result panel. Do not publish a
draft with red items unresolved.

## Internet research in Sanity Studio

The Studio agent uses the same scrub through the website's server-side
research endpoint, `atrseng.co.ke/api/research` (a Cloudflare Pages
Function in `functions/api/research.js`), because browsers cannot fetch
search engines or authority sites directly. In the agent form, keep
**"Scrub the web for verified references"** ticked: the draft's Sources
register then cites live, verified external references instead of the
standing list, and the quality gate reports how many were cited. A
**Backlink Prospects Finder** card under the form runs the mention and
directory scrub on demand.

Coverage is region-limited without a search API key. To fix that once, for
both Studio and CLI-quality results: add `BRAVE_SEARCH_API_KEY` (free at
brave.com/search/api) under Cloudflare Pages → the atrseng project →
Settings → Environment variables (Production), then redeploy the Pages
project. The endpoint picks the key up automatically.

## Automatic keyword, publication type and SERP brief

The Studio form is deliberately minimal: **topic, service, author,
Generate**. Everything in this section runs in the background when you
click Generate (overrides live under the collapsed **Optional extras**).
The agent:

1. **Selects the publication type from the title's language** (rules and
   requirements → Policy and regulatory analysis; how-to and stages →
   Practical engineering guide; what/when questions → Explainer; delivered
   project stories → Case study; and so on). If the live SERP is dominated
   by guides or authority pages, that can refine the choice.
2. **Researches the primary keyword** from phrases in the titles that are
   actually ranking (discipline phrases only; generic words cannot win),
   falling back to the discipline's proven seed keywords.
3. **Writes the SERP brief for you**: what the top Google results look
   like — page types winning, how many titles use the exact keyword (zero
   is an opening for an exact keyword-first title), PDF/video features to
   match, and the top five results with domains. It appears under Optional
   extras after generation if you want to review or edit it.

Audience, geographic focus, search intent, the scrub toggle and the
evidence preview were also removed from the main form: intent and type
are detected, geography defaults to Kenya and East Africa, research
always runs, and cited evidence is listed in the result panel instead.
CLI equivalent: `node scripts/atrs-content-agent.mjs --analyze "Your title" "Service Discipline"`.

## The topic knowledge bank

Topic suggestions come from three layers: today's news pitches, live web
research, and a built-in **knowledge bank of 119 topics** (106 curated
evergreen topics across the eight disciplines, plus case-study topics
derived automatically from the project portfolio). The bank is bundled
into the Studio and shuffled on every fetch, so **Suggest Different
Topics** cycles through dozens of options per service (five at a time)
instead of repeating the few pages live scraping can see. To grow it:
add entries to `CURATED` in `scripts/build-topic-bank.mjs`, run
`npm run topics`, and redeploy the Studio. New project pages also become
case-study topics automatically when the bank is regenerated.

## Daily news research (the n8n workflow, rebuilt in our stack)

A GitHub Actions job (`.github/workflows/daily-research.yml`) runs
`scripts/daily-research.mjs` every day at 08:00 Nairobi. It fetches Google
News RSS for traffic, road safety, transport planning and mobility across
Kenya, Somalia and East Africa; dedupes against a committed memory file
(`research-digests/seen-stories.json`, so stories are never re-pitched);
scores by relevance, region, source authority and timeliness; maps each
story to a service discipline; and builds a topic pitch with an ATRS
angle and evidence gaps. The best pitches are enriched with keyword
research, then published to:

- `public/daily-topics.json` — the feed. The Studio agent's **Suggest
  Topics** shows today's pitches for the selected service first, badged
  "📰 News peg", ahead of evergreen researched topics. News pitches are
  pegs, not articles to rewire: the draft is written fresh from keyword
  research and project evidence.
- `research-digests/YYYY-MM-DD.md` — the morning digest for humans.

The job commits its outputs, which triggers the normal site deploy: no
n8n server, no extra hosting, nothing to maintain. If the
`OPENAI_API_KEY` repo secret is ever added, an LLM planner pass refines
angles and evidence gaps (same brief as the old n8n workflow); without it
the deterministic planner runs at zero cost. Stories are leads, not
evidence: every fact still needs primary-source verification, which the
evidence-gaps list in each pitch spells out.

## Topic suggestions and rewiring relatable articles

The agent no longer waits for a human to invent the topic. In the Studio
form, **Suggest Topics From Web Research** researches what is ranking for
the service discipline you selected (search results plus topics mined from
authority page slugs) and offers clickable topics. Each carries a target
keyword, a search intent, the source it came from and a rewrite angle.
Clicking one fills the topic, keyword, intent and SERP-note fields, and
sets the **Relatable Article URL (field L)**.

With a relatable URL set, generation also studies that article's
structure: its headings, the questions it answers, and its numeric claims.
The draft is then **rewired**, not copied: it keeps the reader questions
and section themes, answers them in ATRS's own words (their cost and
timeline questions, if ours did not already cover them, are answered with
honest scope-based stock answers), and cites ATRS project evidence. Their
numeric claims are never reused; the result panel lists them under
"Claims flagged to verify". The quality gate scores **content coverage**:
how many of their section themes our own structure covers. Anything under
40% needs a human to strengthen the draft before publishing.

CLI equivalents: `node scripts/atrs-content-agent.mjs --topics "Road Safety Engineering"`
prints researched suggestions; `--rewire <url>` prints an article outline
(structure, questions, claims to verify) before you rewrite it.

## Internet research: references and backlink prospects (CLI)

The CLI agent (`node scripts/atrs-content-agent.mjs <blueprint>`) also
scrubs the web before drafting. Search engines alone are not enough from a
datacentre IP (they localize or block), so it combines, in order: Brave
Search API (`BRAVE_SEARCH_API_KEY`), Bing Web Search API
(`BING_SEARCH_API_KEY`), Bing HTML, DuckDuckGo, plus a direct scrub of
authority sitemaps (KeNHA, KURA, NTSA, NaMATA, Kenya Law). Setting one free
API key (Brave's free tier is enough) makes results Kenya-accurate from
anywhere and is strongly recommended.

Every candidate is fetched and must return live before it can be used.
Scoring favours `.go.ke`, known authorities (KeNHA, KURA, NTSA, NaMATA,
NEMA, World Bank, AfDB, ITDP), universities and PDFs, and penalises likely
competitors. Two relevance gates then apply: the page must carry at least
two of the article's keyword tokens in its title or path, and at most two
references per domain. Survivors (max 5) are written into the draft's
**Sources and Reference Register** as linked citations with an accessed
date. Nothing else is copied from those pages: titles and URLs only, and
page content is treated as untrusted data, never as instructions.

The same run produces **backlink prospects** in
`research/<slug>-references.md` (and `.json`): pages that mention
"ATRS Engineering" without linking to atrseng.co.ke (unlinked mentions are
the easiest legitimate backlink ask), plus Kenyan directory/resource
listings to submit to. Scrubbing cannot create backlinks; only the other
site can link. A human sends the outreach emails. Note the name check is
deliberately strict: "ATRS" alone is also an aviation research society and
a US teachers' retirement system, so only the full trading name counts.

If nothing passes the gates, the draft is created without a web register
and the run says so. Add references by hand in Studio, or supply an API
key. Disable research entirely with `--no-research`.

## Distribution snippets

- **LinkedIn**: post body carries no link. Paste the generated
  "first comment" snippet as the first reply; it holds the URL.
- **WhatsApp** and **newsletter** snippets keep their links as before.

## Publish log and pacing

Each draft shows a publish log: publish date and a review date 90 days
later. Judge the first 90 days on Search Console impressions, not clicks,
and do not re-edit inside the window unless a fact is wrong. Sensible
pacing for this site: 2–4 reviewed pages a week, edited by hand until you
would read them yourself.

## Caveats

The source method's numbers come from software/B2B sites and are
self-reported; treat pacing and the 90-day window as defaults to test on
our own Search Console data, not guarantees. Clicks are not revenue: if a
ranking page does not produce enquiries, fix the offer or the keyword
intent rather than publishing more pages.
