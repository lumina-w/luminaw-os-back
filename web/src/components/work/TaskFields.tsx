import { Field, Input, Select, Textarea } from '@lumina-w/w-ui';
import { useLanguage } from '../../contexts/LanguageContext';
import type { Product, WorkCatalog } from '../../types/api';

export interface TaskFieldsValue {
  title: string;
  description: string;
  department: string;
  product: number | null;
  assignee: number | null;
  priority: string;
  action: string;
  params: Record<string, unknown>;
}

export const emptyTaskFields: TaskFieldsValue = {
  title: '',
  description: '',
  department: 'operations',
  product: null,
  assignee: null,
  priority: 'medium',
  action: '',
  params: {},
};

/** True when every required param of the chosen action has a value. */
export function paramsComplete(value: TaskFieldsValue, catalog: WorkCatalog | null): boolean {
  const action = catalog?.actions.find((item) => item.name === value.action);
  if (!action) return true;
  return action.params.every((param) => !param.required || (value.params[param.name] ?? '') !== '');
}

/** Fields shared by a task and by the template of a schedule or a trigger. */
export function TaskFields({
  value,
  onChange,
  catalog,
  products,
}: {
  value: TaskFieldsValue;
  onChange: (next: TaskFieldsValue) => void;
  catalog: WorkCatalog | null;
  products: Product[];
}) {
  const { t } = useLanguage();
  const w = t.work;
  const set = (patch: Partial<TaskFieldsValue>) => onChange({ ...value, ...patch });
  const action = catalog?.actions.find((item) => item.name === value.action);
  const productOptions = products.map((product) => ({
    value: String(product.id),
    label: product.name,
  }));

  return (
    <>
      <Field label={w.title} required>
        {(control) => (
          <Input
            {...control}
            name="title"
            maxLength={200}
            value={value.title}
            onChange={(event) => set({ title: event.target.value })}
          />
        )}
      </Field>
      <Field label={w.description}>
        {(control) => (
          <Textarea
            {...control}
            name="description"
            value={value.description}
            onChange={(event) => set({ description: event.target.value })}
          />
        )}
      </Field>
      <Field label={w.department}>
        {(control) => (
          <Select
            {...control}
            name="department"
            options={(catalog?.departments ?? []).map((item) => ({
              value: item.value,
              label: w.departments[item.value] ?? item.label,
            }))}
            emptyText={t.common.noOptions}
            value={value.department}
            onValueChange={(next) => set({ department: next })}
          />
        )}
      </Field>
      <Field label={w.priority}>
        {(control) => (
          <Select
            {...control}
            name="priority"
            options={(catalog?.priorities ?? []).map((item) => ({
              value: item.value,
              label: w.priorities[item.value] ?? item.label,
            }))}
            emptyText={t.common.noOptions}
            value={value.priority}
            onValueChange={(next) => set({ priority: next })}
          />
        )}
      </Field>
      <Field label={w.product}>
        {(control) => (
          <Select
            {...control}
            name="product"
            options={[{ value: '', label: w.noProduct }, ...productOptions]}
            emptyText={t.common.noOptions}
            value={value.product === null ? '' : String(value.product)}
            onValueChange={(next) => set({ product: next ? Number(next) : null })}
          />
        )}
      </Field>
      <Field label={w.action}>
        {(control) => (
          <Select
            {...control}
            name="action"
            options={[
              { value: '', label: w.noAction },
              ...(catalog?.actions ?? []).map((item) => ({
                value: item.name,
                label: w.actions[item.name] ?? item.label,
              })),
            ]}
            emptyText={t.common.noOptions}
            value={value.action}
            onValueChange={(next) => set({ action: next, params: {} })}
          />
        )}
      </Field>
      {action?.params.map((param) => (
        <Field key={param.name} label={param.label} required={param.required}>
          {(control) =>
            param.kind === 'product' ? (
              <Select
                {...control}
                name={`param-${param.name}`}
                options={productOptions}
                emptyText={t.common.noOptions}
                value={
                  value.params[param.name] === undefined ? '' : String(value.params[param.name])
                }
                onValueChange={(next) =>
                  set({ params: { ...value.params, [param.name]: next ? Number(next) : '' } })
                }
              />
            ) : (
              <Input
                {...control}
                name={`param-${param.name}`}
                type={param.kind === 'int' ? 'number' : 'text'}
                value={String(value.params[param.name] ?? '')}
                onChange={(event) =>
                  set({
                    params: {
                      ...value.params,
                      [param.name]:
                        param.kind === 'int' && event.target.value !== ''
                          ? Number(event.target.value)
                          : event.target.value,
                    },
                  })
                }
              />
            )
          }
        </Field>
      ))}
      {!value.action && (
        <Field label={w.assignee}>
          {(control) => (
            <Select
              {...control}
              name="assignee"
              options={[
                { value: '', label: w.unassigned },
                ...(catalog?.assignees ?? []).map((item) => ({
                  value: String(item.id),
                  label: item.kind === 'agent' ? `${item.name} (${w.agent})` : item.name,
                })),
              ]}
              emptyText={t.common.noOptions}
              value={value.assignee === null ? '' : String(value.assignee)}
              onValueChange={(next) => set({ assignee: next ? Number(next) : null })}
            />
          )}
        </Field>
      )}
    </>
  );
}
