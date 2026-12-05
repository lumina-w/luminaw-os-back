import { Checkbox, Field, Input, Select, Text, Textarea } from '@lumina-w/w-ui';
import { useLanguage } from '../../contexts/LanguageContext';
import type { AgentRuntime, AgentSpec, WorkCatalog } from '../../types/api';

export const emptySpec: AgentSpec = {
  department: 'operations',
  runtime: 'external',
  capability: '',
  autonomy_level: 0,
  objectives: '',
  instructions: '',
  knowledge_sources: [],
  tools: [],
  approval_rules: [],
  model: '',
  budget_per_run_usd: null,
  budget_per_month_usd: null,
  daily_run_limit: null,
  github_repository: '',
  github_workflow: '',
  github_label: '',
};

export function specOf(source: AgentSpec): AgentSpec {
  return Object.fromEntries(
    Object.keys(emptySpec).map((key) => [key, source[key as keyof AgentSpec]]),
  ) as unknown as AgentSpec;
}

const RUNTIMES: AgentRuntime[] = ['external', 'github', 'worker'];

/** The agent specification: department, runtime, autonomy, instructions, tools, approvals and budgets. */
export function AgentSpecFields({
  value,
  onChange,
  catalog,
}: {
  value: AgentSpec;
  onChange: (next: AgentSpec) => void;
  catalog: WorkCatalog | null;
}) {
  const { t } = useLanguage();
  const g = t.agents;
  const set = (patch: Partial<AgentSpec>) => onChange({ ...value, ...patch });
  const toggle = (list: string[], name: string, on: boolean) =>
    on ? [...list.filter((item) => item !== name), name] : list.filter((item) => item !== name);
  const actions = catalog?.actions ?? [];

  return (
    <>
      <Field label={g.department}>
        {(control) => (
          <Select
            {...control}
            name="department"
            options={(catalog?.departments ?? []).map((item) => ({
              value: item.value,
              label: t.work.departments[item.value] ?? item.label,
            }))}
            emptyText={t.common.noOptions}
            value={value.department}
            onValueChange={(next) => set({ department: next })}
          />
        )}
      </Field>
      <Field label={g.runtime}>
        {(control) => (
          <Select
            {...control}
            name="runtime"
            options={RUNTIMES.map((item) => ({ value: item, label: g.runtimes[item] }))}
            emptyText={t.common.noOptions}
            value={value.runtime}
            onValueChange={(next) => set({ runtime: next as AgentRuntime })}
          />
        )}
      </Field>
      <Field label={g.autonomy} helper={g.autonomyPromotionHelp}>
        {(control) => (
          <Select
            {...control}
            name="autonomy_level"
            options={g.autonomyLevels
              .map((label, level) => ({ value: String(level), label }))
              .filter((option) => Number(option.value) <= Math.max(2, value.autonomy_level))}
            emptyText={t.common.noOptions}
            value={String(value.autonomy_level)}
            onValueChange={(next) => set({ autonomy_level: Number(next) })}
          />
        )}
      </Field>
      {value.runtime === 'github' && (
        <>
          <Field label={g.githubRepository}>
            {(control) => (
              <Input
                {...control}
                name="github_repository"
                maxLength={140}
                value={value.github_repository}
                onChange={(event) => set({ github_repository: event.target.value.trim() })}
              />
            )}
          </Field>
          <Field label={g.githubWorkflow} required>
            {(control) => (
              <Input
                {...control}
                name="github_workflow"
                maxLength={120}
                value={value.github_workflow}
                onChange={(event) => set({ github_workflow: event.target.value.trim() })}
              />
            )}
          </Field>
          <Field label={g.githubLabel}>
            {(control) => (
              <Input
                {...control}
                name="github_label"
                maxLength={50}
                value={value.github_label}
                onChange={(event) => set({ github_label: event.target.value.trim() })}
              />
            )}
          </Field>
        </>
      )}
      {value.runtime === 'worker' && (
        <Field label={g.capability}>
          {(control) => (
            <Select
              {...control}
              name="capability"
              options={Object.entries(g.capabilities).map(([key, label]) => ({
                value: key,
                label,
              }))}
              emptyText={t.common.noOptions}
              value={value.capability}
              onValueChange={(next) => set({ capability: next })}
            />
          )}
        </Field>
      )}
      {value.runtime === 'worker' && (
        <Field label={g.model} helper={g.modelHelp}>
          {(control) => (
            <Input
              {...control}
              name="model"
              maxLength={60}
              value={value.model}
              onChange={(event) => set({ model: event.target.value.trim() })}
            />
          )}
        </Field>
      )}
      <Field label={g.objectives}>
        {(control) => (
          <Textarea
            {...control}
            name="objectives"
            value={value.objectives}
            onChange={(event) => set({ objectives: event.target.value })}
          />
        )}
      </Field>
      <Field label={g.instructions}>
        {(control) => (
          <Textarea
            {...control}
            name="instructions"
            value={value.instructions}
            onChange={(event) => set({ instructions: event.target.value })}
          />
        )}
      </Field>
      <Field label={g.knowledgeSources}>
        {(control) => (
          <Textarea
            {...control}
            name="knowledge_sources"
            value={value.knowledge_sources.join('\n')}
            onChange={(event) =>
              set({
                knowledge_sources: event.target.value
                  .split('\n')
                  .map((line) => line.trim())
                  .filter(Boolean),
              })
            }
          />
        )}
      </Field>
      <Field label={g.budgetPerRun}>
        {(control) => (
          <Input
            {...control}
            name="budget_per_run_usd"
            type="number"
            min={0}
            step="0.01"
            value={value.budget_per_run_usd ?? ''}
            onChange={(event) => set({ budget_per_run_usd: event.target.value || null })}
          />
        )}
      </Field>
      <Field label={g.budgetPerMonth}>
        {(control) => (
          <Input
            {...control}
            name="budget_per_month_usd"
            type="number"
            min={0}
            step="0.01"
            value={value.budget_per_month_usd ?? ''}
            onChange={(event) => set({ budget_per_month_usd: event.target.value || null })}
          />
        )}
      </Field>
      <Field label={g.dailyRunLimit}>
        {(control) => (
          <Input
            {...control}
            name="daily_run_limit"
            type="number"
            min={1}
            step="1"
            value={value.daily_run_limit ?? ''}
            onChange={(event) =>
              set({ daily_run_limit: event.target.value ? Number(event.target.value) : null })
            }
          />
        )}
      </Field>
      {actions.length > 0 && (
        <fieldset className="grid gap-(--w-space-2)">
          <legend>
            <Text as="span" variant="label-md">
              {g.tools}
            </Text>
          </legend>
          {actions.map((item) => (
            <Checkbox
              key={item.name}
              name={`tool-${item.name}`}
              checked={value.tools.includes(item.name)}
              onChange={(event) =>
                set({ tools: toggle(value.tools, item.name, event.target.checked) })
              }
            >
              {t.work.actions[item.name] ?? item.label}
            </Checkbox>
          ))}
        </fieldset>
      )}
      {value.tools.length > 0 && (
        <fieldset className="grid gap-(--w-space-2)">
          <legend>
            <Text as="span" variant="label-md">
              {g.approvalRules}
            </Text>
          </legend>
          {value.tools.map((name) => (
            <Checkbox
              key={name}
              name={`approval-${name}`}
              checked={value.approval_rules.includes(name)}
              onChange={(event) =>
                set({ approval_rules: toggle(value.approval_rules, name, event.target.checked) })
              }
            >
              {t.work.actions[name] ?? name}
            </Checkbox>
          ))}
        </fieldset>
      )}
    </>
  );
}
