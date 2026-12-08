"""Client project lifecycle with Scrum. Refusals are `TaskStateError` sentences (catalogued in api/errors)."""

import re
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from governance.clock import action_time
from hub import github
from hub.models import Repository
from work import engine
from work.engine import TaskStateError
from work.models import Department, Run, Task

from projects.models import ClientProject, Deliverable, Milestone, Sprint, SprintReport, Story

BOARD = {
    "todo": (Task.Status.TODO,),
    "in_progress": (Task.Status.IN_PROGRESS, Task.Status.QUEUED, Task.Status.RUNNING),
    "blocked": (Task.Status.BLOCKED, Task.Status.FAILED),
    "done": (Task.Status.DONE,),
}


def project_from_won(opportunity, user):
    """A won opportunity for a service (custom software) opens its client project, once."""
    if opportunity.service_id is None or opportunity.client_id is None:
        return None
    existing = ClientProject.objects.filter(opportunity=opportunity).first()
    if existing:
        return existing
    contract = opportunity.contracts.order_by("-start_date").first()
    return ClientProject.objects.create(
        name=f"{opportunity.client.name}: {opportunity.service.name}"[:160],
        client=opportunity.client,
        opportunity=opportunity,
        contract=contract,
        service=opportunity.service,
        budget=opportunity.amount,
        currency=opportunity.currency,
        requirements=opportunity.next_action,
        created_by=user if getattr(user, "is_authenticated", False) else None,
    )


@transaction.atomic
def add_story(project, user, *, title, description="", acceptance_criteria=(), points=None, estimate_hours=None, assignee=None, written_by_agent=False):
    if project.status in {ClientProject.Status.DONE, ClientProject.Status.CANCELLED}:
        raise TaskStateError("This project is closed.")
    rank = (project.stories.order_by("-rank").values_list("rank", flat=True).first() or 0) + 1
    task = engine.spawn(
        title=title[:200], description=description, department=Department.ENGINEERING, product=project.product,
        assignee=assignee, created_by=user if getattr(user, "is_authenticated", False) else None,
    )
    return Story.objects.create(
        project=project, task=task, acceptance_criteria=list(acceptance_criteria), points=points,
        estimate_hours=estimate_hours, rank=rank, written_by_agent=written_by_agent,
    )


def plan_sprint(project, *, goal="", start_date=None):
    if project.status in {ClientProject.Status.DONE, ClientProject.Status.CANCELLED}:
        raise TaskStateError("This project is closed.")
    last = project.sprints.order_by("-number").first()
    start = start_date or (last.end_date + timedelta(days=1) if last else project.start_date or timezone.localdate())
    return Sprint.objects.create(
        project=project, number=(last.number + 1) if last else 1, goal=goal[:300],
        start_date=start, end_date=start + timedelta(days=project.sprint_length_days - 1),
    )


@transaction.atomic
def start_sprint(sprint):
    if sprint.status != Sprint.Status.PLANNED:
        raise TaskStateError("Only a planned sprint can start.")
    if sprint.project.sprints.filter(status=Sprint.Status.ACTIVE).exists():
        raise TaskStateError("Close the active sprint first.")
    sprint.status = Sprint.Status.ACTIVE
    sprint.save(update_fields=["status"])
    Task.objects.filter(story__sprint=sprint, status__in=Task.OPEN).update(due_date=sprint.end_date)
    project = sprint.project
    if project.status == ClientProject.Status.PLANNING:
        project.status = ClientProject.Status.ACTIVE
        project.start_date = project.start_date or sprint.start_date
        project.save(update_fields=["status", "start_date", "updated_at"])


def move_story(story, sprint):
    """Into a planned or active sprint of the same project, or back to the backlog with None."""
    if story.task.status in Task.CLOSED:
        raise TaskStateError("A finished story stays where it was done.")
    if sprint is not None:
        if sprint.project_id != story.project_id:
            raise TaskStateError("That sprint belongs to another project.")
        if sprint.status not in {Sprint.Status.PLANNED, Sprint.Status.ACTIVE}:
            raise TaskStateError("Stories only go into a planned or active sprint.")
    story.sprint = sprint
    story.save(update_fields=["sprint"])
    story.task.due_date = sprint.end_date if sprint is not None and sprint.status == Sprint.Status.ACTIVE else None
    story.task.save(update_fields=["due_date", "updated_at"])


def review_sprint(sprint, notes):
    if sprint.status != Sprint.Status.ACTIVE:
        raise TaskStateError("Only the active sprint goes to review.")
    sprint.status, sprint.review_notes = Sprint.Status.REVIEW, notes
    sprint.save(update_fields=["status", "review_notes"])


@transaction.atomic
def close_sprint(sprint, *, went_well="", to_improve="", action_items=""):
    """The retrospective closes the sprint; what was not finished returns to the backlog."""
    if sprint.status != Sprint.Status.REVIEW:
        raise TaskStateError("Review the sprint before its retrospective.")
    sprint.status, sprint.closed_at = Sprint.Status.CLOSED, action_time()
    sprint.went_well, sprint.to_improve, sprint.action_items = went_well, to_improve, action_items
    sprint.save(update_fields=["status", "closed_at", "went_well", "to_improve", "action_items"])
    unfinished = sprint.stories.exclude(task__status=Task.Status.DONE)
    returned = list(unfinished.values_list("pk", flat=True))
    unfinished.update(sprint=None)
    return returned


def board(sprint):
    columns = {key: [] for key in BOARD}
    for story in sprint.stories.select_related("task__assignee").order_by("rank"):
        for key, statuses in BOARD.items():
            if story.task.status in statuses:
                columns[key].append(story)
                break
    return columns


def _points(stories):
    return sum(story.points or 0 for story in stories)


def sprint_facts(sprint):
    stories = list(sprint.stories.select_related("task"))
    done = [story for story in stories if story.task.status == Task.Status.DONE]
    return {
        "project": sprint.project.name,
        "client": sprint.project.client.name,
        "sprint": sprint.number,
        "goal": sprint.goal,
        "dates": f"{sprint.start_date.isoformat()} to {sprint.end_date.isoformat()}",
        "done": [story.task.title for story in done],
        "not_done": [story.task.title for story in stories if story.task.status != Task.Status.DONE],
        "points_done": _points(done),
        "points_planned": _points(stories),
        "review_notes": sprint.review_notes,
        "deliverables": [f"{item.title} ({item.get_status_display()})" for item in sprint.project.deliverables.all()],
        "next_milestone": next(
            (f"{item.title} {item.date.isoformat()}" for item in sprint.project.milestones.filter(reached=False).order_by("date")), ""
        ),
    }


def plain_report(facts):
    lines = [f"{facts['project']}: sprint {facts['sprint']} ({facts['dates']})"]
    if facts["goal"]:
        lines.append(f"Goal: {facts['goal']}")
    lines.append(f"Completed ({facts['points_done']} of {facts['points_planned']} points):")
    lines.extend(f"- {title}" for title in facts["done"] or ["Nothing completed yet."])
    if facts["not_done"]:
        lines.append("Moves to the next sprint:")
        lines.extend(f"- {title}" for title in facts["not_done"])
    if facts["review_notes"]:
        lines.append(f"Review: {facts['review_notes']}")
    if facts["deliverables"]:
        lines.append("Deliverables: " + "; ".join(facts["deliverables"]))
    if facts["next_milestone"]:
        lines.append(f"Next milestone: {facts['next_milestone']}")
    return "\n".join(lines)


def approve_report(report, user):
    if report.status != SprintReport.Status.DRAFT:
        raise TaskStateError("Only a draft report can be approved.")
    report.status, report.approved_by, report.approved_at = SprintReport.Status.APPROVED, user, timezone.now()
    report.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])


def mark_report_sent(report):
    if report.status != SprintReport.Status.APPROVED:
        raise TaskStateError("Only an approved report can be sent.")
    report.status, report.sent_at = SprintReport.Status.SENT, action_time()
    report.save(update_fields=["status", "sent_at", "updated_at"])


def edit_report(report, body):
    if report.status == SprintReport.Status.SENT:
        raise TaskStateError("A sent report cannot change.")
    report.body, report.status, report.approved_by, report.approved_at = body, SprintReport.Status.DRAFT, None, None
    report.save(update_fields=["body", "status", "approved_by", "approved_at", "updated_at"])


REPO_NAME = re.compile(r"^[A-Za-z0-9._-]{1,100}$")


def create_repository(project, template, name):
    """A project repository from a dev-standards template, under the configured organization."""
    if not github.configured():
        raise TaskStateError("The GitHub App is not configured.")
    if not settings.GITHUB_PROJECT_OWNER or template not in settings.GITHUB_PROJECT_TEMPLATES:
        raise TaskStateError("That repository template is not configured.")
    if not REPO_NAME.match(name):
        raise TaskStateError("Use letters, digits, dots, dashes or underscores for the repository name.")
    with github.GitHubClient() as client:
        body = client.generate_from_template(template, settings.GITHUB_PROJECT_OWNER, name, description=f"{project.client.name}: {project.name}")
    repository, _ = Repository.objects.update_or_create(
        full_name=body["full_name"],
        defaults={"html_url": body["html_url"], "private": body.get("private", True), "default_branch": body.get("default_branch") or "main", "product": project.product},
    )
    project.repositories.add(repository)
    return repository


def project_figures(project):
    """Planned against actual: hours, cost of hours, AI cost and delivery. Money stays in the project currency."""
    stories = project.stories.select_related("task")
    tenth = Decimal("0.1")
    estimate = (stories.aggregate(total=Sum("estimate_hours"))["total"] or Decimal(0)).quantize(tenth)
    actual = (stories.aggregate(total=Sum("actual_hours"))["total"] or Decimal(0)).quantize(tenth)
    ai_cost = Run.objects.filter(task__story__project=project).aggregate(total=Sum("cost_usd"))["total"] or Decimal(0)
    hours_cost = actual * project.hourly_cost if project.hourly_cost is not None else None
    closed = project.sprints.filter(status=Sprint.Status.CLOSED)
    velocity = [_points(sprint.stories.filter(task__status=Task.Status.DONE)) for sprint in closed]
    total_points, done_points = _points(stories), _points(stories.filter(task__status=Task.Status.DONE))
    return {
        "estimated_hours": str(project.estimated_hours if project.estimated_hours is not None else estimate),
        "story_estimate_hours": str(estimate),
        "actual_hours": str(actual),
        "hours_cost": None if hours_cost is None else str(hours_cost.quantize(Decimal("0.01"))),
        "ai_cost_usd": str(ai_cost.quantize(Decimal("0.0001"))),
        "budget": None if project.budget is None else str(project.budget),
        "currency": project.currency,
        "points_total": total_points,
        "points_done": done_points,
        "velocity": velocity,
        "deliverables": {row: project.deliverables.filter(status=row).count() for row in Deliverable.Status.values},
        "milestones_reached": project.milestones.filter(reached=True).count(),
        "milestones_total": Milestone.objects.filter(project=project).count(),
    }
