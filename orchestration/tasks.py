from procrastinate.contrib.django import app

from work.tasks import WORK_QUEUE

from orchestration import actions, knowledge, orchestrator
from orchestration.claude import AgentRunError
from work.models import Objective


@app.periodic(cron="0 11 * * *", periodic_id="agents-daily-briefing")
@app.task(name="agents.daily_briefing", queue=WORK_QUEUE, queueing_lock="agents-daily-briefing")
def daily_briefing(timestamp: int = 0):
    """06:00 Colombia time."""
    actions.compose_briefing()


@app.periodic(cron="0 12 * * 1", periodic_id="agents-weekly-triage")
@app.task(name="agents.appsec_triage", queue=WORK_QUEUE, queueing_lock="agents-weekly-triage")
def weekly_triage(timestamp: int = 0):
    """Mondays, 07:00 Colombia time."""
    actions.triage()


@app.periodic(cron="0 9 * * *", periodic_id="agents-knowledge-index")
@app.task(name="agents.index_knowledge", queue=WORK_QUEUE, queueing_lock="agents-knowledge-index")
def index_knowledge(timestamp: int = 0):
    knowledge.index()


@app.task(name="agents.plan_objective", queue=WORK_QUEUE)
def plan_objective(objective_id: int, user_id: int | None = None):
    from django.contrib.auth import get_user_model

    objective = Objective.objects.filter(pk=objective_id).first()
    if objective is None:
        return
    user = get_user_model().objects.filter(pk=user_id).first() if user_id else None
    try:
        orchestrator.propose(objective, user)
    except AgentRunError:
        pass  # recorded on the run; the objective stays a draft and the owner can retry
