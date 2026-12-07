"""The marketing agent (autonomy 1 to 2): content drafts and calendar proposals. What it writes waits for
the owner's approval before anything is published, until the owner promotes it to limited autonomy (level 3)."""

from datetime import datetime, time, timedelta
from typing import Literal

from django.utils import timezone
from pydantic import BaseModel, ConfigDict

from orchestration import claude, knowledge
from work.actions import ActionError, Param, register

from marketing.models import Campaign, Channel, ContentItem

MAX_IDEAS = 20


class ContentDraft(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str
    body: str


class Idea(BaseModel):
    model_config = ConfigDict(extra="forbid")

    day_offset: int
    channel: Literal["blog", "linkedin", "instagram", "facebook", "x", "tiktok", "youtube", "email"]
    kind: Literal["post", "article", "email", "video"]
    title: str
    brief: str


class CalendarProposal(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ideas: list[Idea]


GUIDE = {
    Channel.BLOG: "A complete article in Markdown: title, introduction, sections with headings, conclusion and call to action. Use the target keyword naturally in the title, first paragraph and one heading.",
    Channel.LINKEDIN: "A LinkedIn post of at most 1300 characters: a hook in the first line, short paragraphs, one call to action, at most three hashtags.",
    Channel.INSTAGRAM: "An Instagram caption of at most 600 characters plus a short description of the image or carousel to produce, then at most eight hashtags.",
    Channel.FACEBOOK: "A Facebook post of at most 500 characters with one call to action.",
    Channel.X: "One post of at most 280 characters, or a thread of at most five posts separated by blank lines.",
    Channel.TIKTOK: "A script for a video under 45 seconds: hook, three beats and call to action, with on-screen text.",
    Channel.YOUTUBE: "A video script with title, description of at most 300 characters and the outline with timestamps.",
    Channel.EMAIL: "An email with subject line, preview text and body of at most 250 words with one call to action.",
}


def _campaign_facts(campaign):
    if campaign is None:
        return ""
    lines = [f"Campaign: {campaign.name}", f"Objective: {campaign.objective}", f"From {campaign.starts_on}" + (f" to {campaign.ends_on}" if campaign.ends_on else "")]
    if campaign.product_id:
        lines.append(f"Product: {campaign.product.name}. {campaign.product.description}")
    return "\n".join(lines) + "\n\n"


@register(
    "agents.draft_content",
    label="Draft a calendar piece (marketing agent)",
    description="The marketing agent writes a piece of the editorial calendar from its brief; it waits for approval before it is published.",
    params={"content": Param("int", "Content item id")},
)
def draft_content(task, params):
    item = ContentItem.objects.select_related("campaign__product", "product").filter(pk=params["content"]).first()
    if item is None:
        raise ActionError("The piece no longer exists.")
    if item.status not in (ContentItem.Status.IDEA, ContentItem.Status.DRAFT, ContentItem.Status.REJECTED):
        raise ActionError("Only an idea, a draft or a rejected piece can be drafted.")
    product = item.product or (item.campaign.product if item.campaign_id else None)
    prompt = (
        _campaign_facts(item.campaign)
        + (f"Product: {product.name}. {product.description}\n\n" if product and not item.campaign_id else "")
        + f"Channel: {item.get_channel_display()}. Format: {item.get_kind_display()}.\nTitle idea: {item.title}\nBrief: {item.brief or 'none'}\n"
        + (f"Target keyword: {item.keyword}\n" if item.keyword else "")
        + (f"The owner rejected the previous draft: {item.review_note}\n" if item.review_note and item.status == ContentItem.Status.REJECTED else "")
        + f"\n{GUIDE.get(item.channel, 'Write the piece for the channel.')} "
        + ("Write in Spanish for a Colombian audience. " if item.language == "es" else "Write in English. ")
        + "Never invent figures, customers, testimonials, prices or dates that the facts do not give; use only the product facts and the knowledge provided. Never use em-dashes."
    )
    try:
        draft, run = claude.ask(
            claude.worker_agent("marketing"), prompt, ContentDraft, title=f"Content: {item.title}"[:200],
            context=knowledge.context_for(product, query=item.keyword or item.title), task=task, action="agents.draft_content",
        )
    except claude.AgentRunError as exc:
        raise ActionError(str(exc)) from exc
    item.title, item.body = draft.title[:200], draft.body
    item.status, item.drafted_by_agent, item.run = ContentItem.Status.DRAFT, True, run
    item.save(update_fields=["title", "body", "status", "drafted_by_agent", "run", "updated_at"])
    return {"content": item.pk, "run": run.pk}


@register(
    "agents.content_calendar",
    label="Propose an editorial calendar (marketing agent)",
    description="The marketing agent proposes the calendar of a campaign as ideas with channel, date and brief; nothing is written or published yet.",
    params={"campaign": Param("int", "Campaign id"), "weeks": Param("int", "Weeks to plan", required=False)},
)
def content_calendar(task, params):
    campaign = Campaign.objects.select_related("product").filter(pk=params["campaign"]).first()
    if campaign is None:
        raise ActionError("The campaign no longer exists.")
    weeks = max(1, min(8, int(params.get("weeks") or 4)))
    start = max(campaign.starts_on, timezone.localdate())
    channels = ", ".join(campaign.channels) if campaign.channels else "the channels that fit the objective"
    taken = list(ContentItem.objects.filter(campaign=campaign).values_list("title", flat=True)[:50])
    prompt = (
        _campaign_facts(campaign)
        + f"Plan the editorial calendar for the next {weeks} weeks starting {start} on {channels}. "
        + f"Give at most {MAX_IDEAS} ideas; day_offset counts days from {start} (0 to {weeks * 7 - 1}). Each brief says the message, the audience and the call to action. "
        + "Balance the channels, avoid two pieces on the same channel the same day, and do not repeat these existing pieces: "
        + ("; ".join(taken) if taken else "none")
        + ". Write titles and briefs in Spanish. Never invent figures or customers."
    )
    try:
        proposal, run = claude.ask(
            claude.worker_agent("marketing"), prompt, CalendarProposal, title=f"Calendar: {campaign.name}"[:200],
            context=knowledge.context_for(campaign.product, query=campaign.objective[:200]), task=task, action="agents.content_calendar",
        )
    except claude.AgentRunError as exc:
        raise ActionError(str(exc)) from exc
    created = []
    for idea in proposal.ideas[:MAX_IDEAS]:
        day = start + timedelta(days=max(0, min(weeks * 7 - 1, idea.day_offset)))
        created.append(
            ContentItem.objects.create(
                campaign=campaign, product=campaign.product, channel=idea.channel, kind=idea.kind, title=idea.title[:200], brief=idea.brief,
                scheduled_for=timezone.make_aware(datetime.combine(day, time(9, 0))), status=ContentItem.Status.IDEA, drafted_by_agent=True,
                run=run, created_by=task.created_by,
            ).pk
        )
    return {"campaign": campaign.pk, "content": created, "run": run.pk}
