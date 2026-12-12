'use client';

import type { ReactNode } from 'react';
import { Checkbox } from '@/components/atoms/form/form';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { Heading, Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { Disclosure } from '@/components/molecules/disclosure/disclosure';
import { cn } from '@/lib/cn';

export interface ProcessGuideStep {
  id: string;
  title: ReactNode;
  /** Name of the step as plain text, for the checkbox ("Send the proposal"). */
  name: string;
  /** How to do it: instructions, links, templates. */
  content?: ReactNode;
  /** Who does it or how long it takes. */
  meta?: ReactNode;
  done?: boolean;
}

export interface ProcessGuideProps {
  title: ReactNode;
  description?: ReactNode;
  steps: readonly ProcessGuideStep[];
  /** Marks a step done or pending; without it the steps are read-only. */
  onToggle?: (stepId: string, done: boolean) => void;
  /** "3 of 7 done". */
  progressLabel: (done: number, total: number) => string;
  /** Why the checkboxes are read-only, when there is no `onToggle`. */
  readOnlyReason?: string;
  className?: string;
}

/** A process as a checklist of steps, each with its instructions and the progress on top. */
export function ProcessGuide({
  title,
  description,
  steps,
  onToggle,
  progressLabel,
  readOnlyReason,
  className,
}: ProcessGuideProps) {
  const done = steps.filter((step) => step.done === true).length;
  const label = progressLabel(done, steps.length);
  return (
    <section className={cn('w-process-guide', className)}>
      <header className="w-process-guide__header">
        <Heading level={2} variant="heading-md">
          {title}
        </Heading>
        {description != null ? (
          <Text as="div" tone="secondary">
            {description}
          </Text>
        ) : undefined}
        <div className="w-process-guide__progress">
          <Text as="span" variant="caption" tone="secondary">
            {label}
          </Text>
          <ProgressBar value={steps.length === 0 ? 0 : (done / steps.length) * 100} label={label} />
        </div>
      </header>
      <ol className="w-process-guide__list">
        {steps.map((step, position) => (
          <li
            key={step.id}
            className={cn(
              'w-process-guide__step',
              step.done === true ? 'w-process-guide__step--done' : undefined,
            )}
          >
            <Checkbox
              checked={step.done === true}
              disabled={onToggle == null}
              disabledReason={readOnlyReason ?? ''}
              onChange={(event) => onToggle?.(step.id, event.target.checked)}
            >
              <VisuallyHidden>{step.name}</VisuallyHidden>
            </Checkbox>
            <div className="w-process-guide__body">
              {step.content != null ? (
                <Disclosure
                  summary={
                    <span className="w-process-guide__title">
                      <span className="w-process-guide__number">{position + 1}.</span> {step.title}
                    </span>
                  }
                  meta={step.meta}
                >
                  {step.content}
                </Disclosure>
              ) : (
                <div className="w-process-guide__plain">
                  <span className="w-process-guide__title">
                    <span className="w-process-guide__number">{position + 1}.</span> {step.title}
                  </span>
                  {step.meta != null ? (
                    <Text as="span" variant="caption" tone="secondary">
                      {step.meta}
                    </Text>
                  ) : undefined}
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
