# Project conventions

- Keep required Flow inputs without defaults and give each a Pydantic `description`.
- Keep optional inputs with defaults and descriptions. Keep working/state fields with defaults and no descriptions.
- Keep sample values in `TEST_INPUTS`; never hide test values in input defaults.
- Crews perform research, evidence review and editorial reasoning. Flow methods handle validation, deterministic file operations and side effects.
- Enforce non-negotiable rules in Python code, not only in agent prompts.
- Any external write must return a stable ID and the Flow must raise if it is missing.
- Set `MODEL` explicitly in `.env`; every LLM must have a request timeout.
- Use AMP integrations for Google Drive and GitHub only after confirming the exact action selectors from the live AMP action listing. Do not invent selector names or replace AMP integrations with custom API clients.
- Never publish to the live ATRS site automatically. Write only to the agreed test branch and preserve human approval before production publishing.
- Never commit `.env`, API keys, AMP tokens, deployment URLs or deployment tokens.
- Do not cache changing web-search results.
- After each behavior change, run `crewai run` and `crewai eval`; inspect traces and confirm assigned tools were called. Do not weaken evaluation criteria to obtain a pass.
- Commit `uv.lock` after dependency resolution. Do not claim the project is runnable or evaluated until those commands have actually passed.

## Working context

- Parent repository: `Quavyl1/atrswebsite`.
- Existing website: `atrs-astro/`, Astro 4 + Keystatic; Insights collection is stored under `atrs-astro/src/content/articles/*`.
- This automation is isolated under `automation/transportation-blog-flow/` and must not change the live website or its production content model without review.
- Selected user configuration: required `topic`; optional `region` default `Kenya and East Africa`; optional `period` default `the last 30 days`; OpenAI; web research; GitHub and Google integrations; test writes on a dedicated branch.
