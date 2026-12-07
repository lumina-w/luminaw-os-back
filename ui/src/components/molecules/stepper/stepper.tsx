import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Index } from '@/components/atoms/index-number/index-number';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { Text } from '@/components/atoms/text/text';

export interface StepperStep {
  /** Stable key; the label is used when it is plain text. */
  id?: string;
  label: ReactNode;
}

export interface StepperProps {
  steps: StepperStep[];
  /** The step on display, counted from 1. */
  current: number;
  /** Accessible name of the progress bar, with the position in words ("Step 1 of 2"). */
  progressLabel: string;
  className?: string;
}

/**
 * Where a person is in a flow split into steps (a password reset, an onboarding): numbered steps
 * in one row, the current one marked, over a progress bar. Steps done and the current one take
 * the brand blue; the ones ahead stay muted. It only shows the position: the flow decides when
 * to move.
 */
export function Stepper({ steps, current, progressLabel, className }: StepperProps) {
  const position = Math.min(Math.max(current, 1), steps.length);
  return (
    <div className={cn('w-stepper', className)}>
      <ol
        className="w-stepper__list"
        style={{ '--w-stepper-count': steps.length } as CSSProperties}
      >
        {steps.map((step, index) => {
          const number = index + 1;
          const state = number < position ? 'done' : number === position ? 'current' : 'ahead';
          return (
            <li
              key={step.id ?? (typeof step.label === 'string' ? step.label : number)}
              aria-current={state === 'current' ? 'step' : undefined}
              className={cn('w-stepper__step', `w-stepper__step--${state}`)}
            >
              <Index value={number} tone={state === 'ahead' ? 'muted' : 'accent'} />
              <Text
                as="span"
                variant="label-md"
                tone={state === 'current' ? 'primary' : 'secondary'}
                className="w-stepper__label"
              >
                {step.label}
              </Text>
            </li>
          );
        })}
      </ol>
      <ProgressBar value={(position / steps.length) * 100} label={progressLabel} />
    </div>
  );
}
