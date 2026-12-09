# ATRS Transportation Research & SEO Blog Flow

## Purpose

A CrewAI Flow that researches a transportation-planning topic, reviews source quality, and creates a technically credible, SEO-ready ATRS Engineering Insight draft. It is separate from the production Astro + Keystatic site. No article is published automatically.

## Confirmed configuration

- **Required input:** `topic` (no default).
- **Optional input:** `region`, default `Kenya and East Africa`.
- **Optional input:** `period`, default `the last 30 days`.
- **LLM provider:** OpenAI.
- **Model:** `openai/gpt-4.1-mini` via the explicit `MODEL` environment variable.
- **Research:** live web search using Serper for the initial local prototype.
- **Integrations selected:** web, GitHub and Google Drive.
- **Test write target:** dedicated GitHub branch `feature/crewai-transportation-blog`; no writes to production content.

## Current implementation

The first flow has three agent roles:

1. Transportation Planning Researcher — finds relevant primary and technical sources.
2. Evidence and Source Reviewer — checks traceability, source dates, claim support and evidence gaps.
3. ATRS Technical SEO Editor — produces an original, cited Markdown article with SEO metadata and regional implications.

The Python Flow validates inputs, applies minimum-content/source guardrails, writes a Markdown draft under `output/drafts/`, and returns the saved draft path as its final result.

## Integrations and remaining connection steps

The GitHub repository connection available in this build session was used to create the isolated feature branch and commit this scaffold. That is not proof that the CrewAI AMP GitHub integration is connected.

The selected Google Drive and GitHub AMP integrations are **not yet wired into agent tools**. Their action selectors must be copied from the live AMP integration listing after the user connects each app. Do not guess names such as `github/create_file` or `google_drive/search_files`. After connection:

1. Connect GitHub and Google Drive in CrewAI AMP → Integrations.
2. Obtain `CREWAI_ENTERPRISE_ACTION_AUTH_TOKEN` from AMP settings and add it locally to `.env`.
3. Inspect the installed/live action names with CrewAI's platform integration tooling.
4. Select the exact read-only Google Drive action and exact GitHub write action. Test the read action first.
5. Restrict GitHub writes to `feature/crewai-transportation-blog` and a draft-only path. Never write to `main` or publish directly into Keystatic production content.
6. Record the exact selected action names and read-only test result in this README before enabling writes.

The initial research prototype uses `SerperDevTool`, so `SERPER_API_KEY` is required. If AMP provides an approved web-search integration for the organization, replace Serper only after confirming its exact action selector and testing it.

## Secrets

Copy `.env.example` to `.env` and supply:

- `OPENAI_API_KEY`
- `SERPER_API_KEY`
- `MODEL=openai/gpt-4.1-mini`
- `CREWAI_TRACING_ENABLED=true`
- `CREWAI_ENTERPRISE_ACTION_AUTH_TOKEN` after AMP app connections are ready

Never commit `.env`.

## Install and run

Requires Python >=3.10 and <3.14, plus `uv`.

```bash
cd automation/transportation-blog-flow
uv tool install crewai
npx skills add crewaiinc/skills
crewai install
cp .env.example .env
# Add OPENAI_API_KEY and SERPER_API_KEY to .env
crewai run
```

The test values are in `TEST_INPUTS` in `src/transportation_blog_flow/main.py`. To run with another topic, use the Flow's kickoff inputs or the CLI's `--inputs` JSON option supported by the installed CrewAI version.

## Evaluation

`eval.jsonc` defines project-specific quality expectations. After installing dependencies and setting secrets:

```bash
crewai run
crewai eval
```

Review the trace to confirm that the researcher and verifier actually used web search. Fix failed criteria without weakening them. Keep the first and latest evaluation grades and report links here.

## Deploy to CrewAI AMP

Deployment is intentionally pending. It requires the user to confirm the browser login code, connect the AMP integrations, provide secrets in the local `.env`, and approve creation of a hosted deployment.

```bash
crewai login
# Confirm the browser code when prompted.
crewai org list
crewai deploy validate
crewai deploy create
crewai deploy status
```

After deployment, run a test kickoff using `TEST_INPUTS`, verify the returned result and all side effects, and only then consider model comparison. Do not expose deployment tokens or URLs in source control.

## Existing ATRS website integration

The current Astro + Keystatic Insights collection lives under `atrs-astro/src/content/articles/*` and uses fields for title, date, topic, excerpt, optional image and image alt text, plus the article body. The initial flow emits standalone Markdown drafts rather than writing to that collection. A later approved integration can map the article into the exact Keystatic content format and create a pull request for review.
