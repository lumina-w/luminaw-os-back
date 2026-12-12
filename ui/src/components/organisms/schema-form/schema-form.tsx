'use client';

import type { FormEvent, ReactNode } from 'react';
import { Checkbox, Input, Textarea } from '@/components/atoms/form/form';
import { Select, type SelectOption } from '@/components/atoms/select/select';
import { DateInput, type DateInputLabels } from '@/components/molecules/date-input/date-input';
import { Field } from '@/components/molecules/field/field';
import { MoneyInput } from '@/components/molecules/money/money-input';
import { TagInput } from '@/components/molecules/tag-input/tag-input';
import { Form } from '@/components/organisms/form/form';
import { cn } from '@/lib/cn';

export type SchemaValue = string | number | boolean | readonly string[] | undefined;
export type SchemaValues = Record<string, SchemaValue>;

interface BaseField {
  name: string;
  label: string;
  helper?: ReactNode;
  placeholder?: string;
  required?: boolean;
  /** Spans both columns in a two-column form. */
  wide?: boolean;
}

export type SchemaField = BaseField &
  (
    | { kind: 'text' | 'email' | 'tel' | 'url' | 'number'; maxLength?: number }
    | { kind: 'textarea'; rows?: number; maxLength?: number }
    | { kind: 'select'; options: SelectOption[]; emptyText: string }
    | { kind: 'checkbox'; text: ReactNode }
    | { kind: 'date'; locale: string; labels: DateInputLabels }
    | { kind: 'money'; currency: string; locale: string }
    | {
        kind: 'tags';
        max?: number;
        limitText?: string;
        removeLabel: (tag: string) => string;
        suggestions?: readonly string[];
      }
  );

export interface SchemaFormProps {
  fields: readonly SchemaField[];
  values: SchemaValues;
  onChange: (values: SchemaValues) => void;
  onSubmit: (values: SchemaValues) => void;
  /** Error per field name. */
  errors?: Partial<Record<string, ReactNode>>;
  submitLabel: string;
  pending?: boolean;
  pendingLabel?: string;
  /** Marks fields that are not required ("Optional"). */
  optionalText?: string;
  title?: string;
  description?: ReactNode;
  /** A tertiary cancel button. */
  cancel?: ReactNode;
  /** Two columns from 640px; a field with `wide` spans both. */
  columns?: 1 | 2;
  className?: string;
}

/**
 * A form built from field specs: each kind maps to its w-ui control with label, helper and error
 * wired. Values are controlled, so the product validates and saves as it needs.
 */
export function SchemaForm({
  fields,
  values,
  onChange,
  onSubmit,
  errors = {},
  submitLabel,
  pending,
  pendingLabel,
  optionalText,
  title,
  description,
  cancel,
  columns = 1,
  className,
}: SchemaFormProps) {
  const set = (name: string, value: SchemaValue) => onChange({ ...values, [name]: value });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(values);
  }

  function control(field: SchemaField) {
    const value = values[field.name];
    switch (field.kind) {
      case 'textarea':
        return (props: object) => (
          <Textarea
            {...props}
            name={field.name}
            rows={field.rows}
            maxLength={field.maxLength}
            value={typeof value === 'string' ? value : ''}
            onChange={(event) => set(field.name, event.target.value)}
          />
        );
      case 'select':
        return (props: { id: string; invalid?: boolean; placeholder?: string }) => (
          <Select
            id={props.id}
            invalid={props.invalid}
            placeholder={props.placeholder}
            name={field.name}
            options={field.options}
            emptyText={field.emptyText}
            value={typeof value === 'string' ? value : undefined}
            onValueChange={(next) => set(field.name, next)}
          />
        );
      case 'date':
        return (props: { id: string; invalid?: boolean; placeholder?: string }) => (
          <DateInput
            id={props.id}
            invalid={props.invalid}
            placeholder={props.placeholder}
            name={field.name}
            locale={field.locale}
            labels={field.labels}
            value={typeof value === 'string' ? value : undefined}
            onValueChange={(next) => set(field.name, next)}
          />
        );
      case 'money':
        return (props: object) => (
          <MoneyInput
            {...props}
            name={field.name}
            currency={field.currency}
            locale={field.locale}
            value={typeof value === 'number' ? value : undefined}
            onValueChange={(next) => set(field.name, next)}
          />
        );
      case 'tags':
        return (props: { id: string; invalid?: boolean; 'aria-describedby'?: string }) => (
          <TagInput
            {...props}
            max={field.max}
            limitText={field.limitText}
            removeLabel={field.removeLabel}
            suggestions={field.suggestions}
            value={Array.isArray(value) ? value : []}
            onValueChange={(next) => set(field.name, next)}
          />
        );
      case 'checkbox':
        return null;
      default:
        return (props: object) => (
          <Input
            {...props}
            type={field.kind}
            name={field.name}
            maxLength={field.maxLength}
            value={typeof value === 'number' || typeof value === 'string' ? value : ''}
            onChange={(event) =>
              set(
                field.name,
                field.kind === 'number'
                  ? event.target.value === ''
                    ? undefined
                    : Number(event.target.value)
                  : event.target.value,
              )
            }
          />
        );
    }
  }

  return (
    <Form
      title={title}
      description={description}
      submitLabel={submitLabel}
      pending={pending}
      pendingLabel={pendingLabel}
      cancel={cancel}
      onSubmit={submit}
      className={cn('w-schema-form', `w-schema-form--${columns}`, className)}
    >
      {fields.map((field) => {
        const wide = cn(field.wide && 'w-schema-form__wide');
        if (field.kind === 'checkbox') {
          return (
            <div key={field.name} className={cn('w-field', wide)}>
              <Checkbox
                name={field.name}
                checked={values[field.name] === true}
                required={field.required}
                invalid={errors[field.name] ? true : undefined}
                onChange={(event) => set(field.name, event.target.checked)}
              >
                {field.text}
              </Checkbox>
            </div>
          );
        }
        const render = control(field)!;
        return (
          <Field
            key={field.name}
            label={field.label}
            helper={field.helper}
            error={errors[field.name]}
            required={field.required}
            placeholder={field.placeholder}
            optionalText={field.required ? undefined : optionalText}
            className={wide || undefined}
          >
            {render}
          </Field>
        );
      })}
    </Form>
  );
}
