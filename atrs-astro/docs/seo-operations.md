# SEO operations checklist

This file records the search and analytics actions that cannot be completed from the repository alone. Complete them in the order shown.

## 1. Restore the `www` host

The apex domain currently resolves, but `www.atrseng.co.ke` returned NXDOMAIN during the December 2026 audit.

In Cloudflare Pages for the `atrswebsite` project:

1. Open **Custom domains**.
2. Add `www.atrseng.co.ke`.
3. Confirm the resulting DNS record is proxied.
4. Confirm or create a redirect rule from `www.atrseng.co.ke/*` to `https://atrseng.co.ke/$1` with status `301`.

Verify all four variants afterwards:

```bash
for u in http://atrseng.co.ke http://www.atrseng.co.ke https://www.atrseng.co.ke https://atrseng.co.ke; do
  echo "== $u"
  curl -sIL "$u" | grep -iE '^(HTTP|location)'
done
```

Expected result: each non-canonical variant makes one 301 hop to `https://atrseng.co.ke/`, followed by a 200.

## 2. Search Console and Bing

1. Add `atrseng.co.ke` in Google Search Console as a **Domain property**.
2. Verify it using the DNS TXT record Google supplies.
3. Submit these four child sitemaps individually:
   - `sitemap-pages.xml`
   - `sitemap-services.xml`
   - `sitemap-projects.xml`
   - `sitemap-insights.xml`
4. Import the verified property into Bing Webmaster Tools from Search Console.
5. Use URL Inspection on the homepage first, then the TIA service, one project, one article and the calculator. Use **Test live URL → View tested page** to confirm the main copy and links are in the rendered HTML.

## 3. GA4 measurement

Create a custom channel group named **AI assistants** and place it above Referral. Use a source regex equivalent to:

```text
.*(chatgpt|openai|perplexity|copilot|gemini|claude).*
```

The site sends these GA4 events:

- `contact_cta_click`
- `capability_statement_click`
- `email_click`
- `phone_click`
- `generate_lead` after a successful proposal request
- `capability_download` after a successful capability-statement request
- `newsletter_signup` after a successful subscription

Mark `generate_lead` as a key event/conversion in GA4. Review landing-page template, event count and key events weekly rather than relying on total sessions alone.

For Search Console brand reporting, start with a case-insensitive custom query regex containing the brand and observed misspellings only. Do not add speculative misspellings until Search Console shows them.

## 4. Sanity publishing webhook

Sanity content is included in the generated sitemap at build time. To rebuild after an editor publishes:

1. In Cloudflare Pages, create a deploy hook for the production branch.
2. In Sanity project `j1m62ej1`, create a webhook for article create, update and delete events.
3. Point the webhook at the Cloudflare deploy hook.
4. Publish a test change and confirm a new Cloudflare deployment starts.

Until this is configured, a repository commit or manual Cloudflare redeploy is required after Sanity publishing.

## 5. Cloudflare crawler policy

The chosen policy is:

- **Search: Allow**
- **Agent: Allow**
- **Training: Disallow**
- **Bot Preference Sync: On**

The repository's `robots.txt` expresses the same policy. Cloudflare managed rules are prepended at the edge, so the dashboard policy must also be changed; a repository-only edit cannot remove an edge block.

In the Cloudflare dashboard:

1. Go to **Security Settings** and filter by **Bot traffic**.
2. Open **AI Crawler and Agent access policies**.
3. Set **Search** to **Allow**.
4. Set **Agent** to **Allow**.
5. Set **Training** to **Disallow**.
6. Turn on **Bot Preference Sync** and save.
7. In **AI Crawl Control → Crawlers**, confirm the search/retrieval crawlers—especially **PerplexityBot**, **OAI-SearchBot** and **Claude-SearchBot**—are set to **Allow**, while training crawlers such as GPTBot and ClaudeBot remain blocked.

Do not change Googlebot or Bingbot access while editing these rules. Recheck the live `robots.txt` and test representative pages after any dashboard change.

## 6. Profiles and Rich Results

- Keep the LinkedIn company URL in the footer and schema identical.
- Add the website and a factual description to the public GitHub profile/repository if it is intended as a public entity profile.
- Do not add Instagram or X profile links until the URLs point to accounts owned by ATRS.
- Validate the homepage, a service page, a project and an article in Google's Rich Results Test after major schema changes.

## 7. Weekly review

Every Monday, record:

1. Brand versus non-brand impressions and clicks.
2. Indexed versus submitted URLs for each child sitemap.
3. Queries at positions 11–30, sorted by impressions.
4. Question queries that should become article headings or new guides.
5. GA4 sessions and key events in the AI assistants channel.
6. Organic proposal requests, capability downloads and newsletter sign-ups.

Use the 28-day trend. Do not react to a single day.
