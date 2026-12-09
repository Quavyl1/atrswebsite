from __future__ import annotations

import os
import re
from datetime import date
from pathlib import Path
from typing import Optional

from crewai import Agent, Crew, LLM, Process, Task
from crewai.flow import Flow, listen, start
from crewai_tools import SerperDevTool
from dotenv import load_dotenv
from pydantic import BaseModel, Field

PROJECT_ROOT = Path(__file__).resolve().parents[2]
OUTPUT_DIR = PROJECT_ROOT / "output" / "drafts"
REQUEST_TIMEOUT_SECONDS = 90

# Test inputs are deliberately separate from Flow state defaults.
TEST_INPUTS = {
    "topic": "How integrated transport planning can improve urban mobility in Nairobi",
    "region": "Kenya and East Africa",
    "period": "the last 30 days",
}


class TransportationBlogState(BaseModel):
    # Required input: no default, with a user-facing description.
    topic: str = Field(description="The transportation planning topic to research and turn into an ATRS insight article.")
    # Optional inputs: defaults and descriptions.
    region: str = Field(default="Kenya and East Africa", description="Geographic focus for the research.")
    period: str = Field(default="the last 30 days", description="Research recency window. Use explicit dates when supplied.")
    # Working fields: defaults, no descriptions.
    research_notes: str = ""
    article_markdown: str = ""
    draft_path: str = ""
    result: str = ""


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug[:80].strip("-") or "transportation-planning-insight"


def _validate_article(markdown: str) -> None:
    """Hard editorial guardrails; these are code checks, not prompt-only rules."""
    words = re.findall(r"\b[\w'-]+\b", markdown)
    links = re.findall(r"https?://[^\s)\]>]+", markdown)
    headings = [line.strip().lower() for line in markdown.splitlines() if line.startswith("#")]
    required_terms = ("key takeaways", "implications for", "references")
    lowered = markdown.lower()

    if len(words) < 750:
        raise ValueError(f"Draft is too short ({len(words)} words; minimum 750).")
    if len(links) < 4:
        raise ValueError(f"Draft must include at least 4 source URLs; found {len(links)}.")
    for term in required_terms:
        if term not in lowered:
            raise ValueError(f"Draft is missing required section/content marker: {term}.")
    if not any("method" in h or "approach" in h for h in headings):
        raise ValueError("Draft must explain its evidence/research approach.")
    if "lorem ipsum" in lowered or "insert source" in lowered:
        raise ValueError("Draft contains placeholder text.")


class TransportationBlogFlow(Flow[TransportationBlogState]):
    @start()
    def validate_inputs(self) -> str:
        if not self.state.topic.strip():
            raise ValueError("topic is required.")
        if not self.state.region.strip():
            raise ValueError("region must not be blank.")
        if not self.state.period.strip():
            raise ValueError("period must not be blank.")
        return self.state.topic.strip()

    @listen(validate_inputs)
    def research_and_draft(self, topic: str) -> str:
        load_dotenv(PROJECT_ROOT / ".env")
        api_key = os.getenv("OPENAI_API_KEY")
        model_name = os.getenv("MODEL")
        serper_key = os.getenv("SERPER_API_KEY")
        if not api_key:
            raise RuntimeError("OPENAI_API_KEY is missing. Add it to automation/transportation-blog-flow/.env.")
        if not model_name:
            raise RuntimeError("MODEL is missing. Set it explicitly in .env; CrewAI's default model is not allowed.")
        if not serper_key:
            raise RuntimeError("SERPER_API_KEY is missing. Add it to .env to enable live web research.")

        llm = LLM(model=model_name, timeout=REQUEST_TIMEOUT_SECONDS)
        search_tool = SerperDevTool()

        researcher = Agent(
            role="Transportation Planning Researcher",
            goal="Find recent, relevant, primary and authoritative evidence about the requested transportation planning topic.",
            backstory=(
                "You are a transport planning research analyst supporting ATRS Engineering, an evidence-led "
                "traffic, transport planning and road safety consultancy working across Africa. Prioritise "
                "government, road authorities, development banks, peer-reviewed research and recognised "
                "technical institutions. Distinguish published facts from interpretation."
            ),
            tools=[search_tool],
            llm=llm,
            verbose=True,
            max_iter=8,
            max_execution_time=240,
        )
        verifier = Agent(
            role="Evidence and Source Reviewer",
            goal="Check the research for source quality, dates, traceability, unsupported claims and regional relevance.",
            backstory=(
                "You are a rigorous technical editor. Reject invented statistics, unverifiable claims, stale "
                "sources presented as recent, and claims without a source URL. Clearly label evidence gaps."
            ),
            tools=[search_tool],
            llm=llm,
            verbose=True,
            max_iter=6,
            max_execution_time=180,
        )
        editor = Agent(
            role="ATRS Technical SEO Editor",
            goal="Turn verified research into a useful, technically credible, search-friendly ATRS insight article.",
            backstory=(
                "You write for transport authorities, road agencies, development partners, infrastructure "
                "developers and built-environment professionals in Africa. Use clear professional English, "
                "avoid hype and keyword stuffing, and never invent ATRS project experience or capabilities."
            ),
            llm=llm,
            verbose=True,
            max_iter=6,
            max_execution_time=180,
        )

        research_task = Task(
            description=(
                "Research the topic: {topic}. Geographic focus: {region}. Recency window: {period}. "
                "Search for current evidence and foundational technical references. Return 6–10 substantive "
                "findings. For every factual finding include the source title, publisher, publication date "
                "(or say date unavailable), direct URL, and what the source actually supports. Include "
                "Kenya/East Africa evidence where available; do not force regional claims when evidence is absent."
            ),
            expected_output="A source-led research brief with 6–10 findings and directly usable source URLs.",
            agent=researcher,
        )
        verification_task = Task(
            description=(
                "Audit the research brief for relevance, authority, date, corroboration and claim-to-source fit. "
                "Use web search to verify important claims and URLs. Return a corrected evidence pack, explicitly "
                "flagging any unverified or conflicting claims. Do not fabricate access to full papers or reports."
            ),
            expected_output="A verified evidence pack with source metadata, supported claims and explicit evidence gaps.",
            agent=verifier,
            context=[research_task],
        )
        article_task = Task(
            description=(
                "Write an original ATRS Engineering Insight article on {topic}, focused on {region}, using "
                "the verified evidence and {period} research window. Produce 900–1,300 words in Markdown. "
                "Include: a compelling H1; a concise standfirst; Key takeaways; an evidence/research approach; "
                "well-structured H2/H3 sections; practical implications for transport authorities and "
                "infrastructure decision-makers; a section titled 'Implications for Kenya and East Africa'; "
                "a conclusion; SEO title (max 60 characters); meta description (max 155 characters); suggested "
                "URL slug; 5–8 natural target keywords; and References with at least four direct source URLs. "
                "Cite claims inline using Markdown links. Do not invent numbers, project details, quotations, "
                "or ATRS credentials. Where evidence is limited, state that plainly. Return only the article "
                "Markdown, not commentary or a fenced code block."
            ),
            expected_output=(
                "A publication-ready 900–1,300 word Markdown article with SEO metadata, regional implications, "
                "inline citations and at least four traceable references."
            ),
            agent=editor,
            context=[research_task, verification_task],
        )

        crew = Crew(
            agents=[researcher, verifier, editor],
            tasks=[research_task, verification_task, article_task],
            process=Process.sequential,
            verbose=True,
        )
        output = crew.kickoff(
            inputs={
                "topic": topic,
                "region": self.state.region,
                "period": self.state.period,
            }
        )
        article = output.raw.strip()
        _validate_article(article)

        OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
        slug = _slugify(topic)
        draft_file = OUTPUT_DIR / f"{date.today().isoformat()}-{slug}.md"
        draft_file.write_text(article + "\n", encoding="utf-8")
        if not draft_file.exists() or draft_file.stat().st_size == 0:
            raise RuntimeError("Draft write failed: no output file was created.")

        self.state.research_notes = "Verified research pack is embedded in the article references and inline citations."
        self.state.article_markdown = article
        self.state.draft_path = str(draft_file.relative_to(PROJECT_ROOT))
        self.state.result = (
            f"Draft created: {self.state.draft_path}\n"
            f"Topic: {self.state.topic}\nRegion: {self.state.region}\nPeriod: {self.state.period}"
        )
        return self.state.result

    @listen(research_and_draft)
    def return_result(self, result: str) -> str:
        # The final Flow step returns a non-empty API result for AMP.
        if not self.state.draft_path or not self.state.article_markdown:
            raise RuntimeError("Flow finished without a saved draft.")
        return result


def kickoff() -> None:
    load_dotenv(PROJECT_ROOT / ".env")
    flow = TransportationBlogFlow()
    result = flow.kickoff(inputs=TEST_INPUTS)
    print(result)


if __name__ == "__main__":
    kickoff()
