import type { ReactNode } from 'react';
import { Index } from '@/components/atoms/index-number/index-number';
import { Heading, Text } from '@/components/atoms/text/text';
import { SectionHeader } from '@/components/molecules/section-header/section-header';
import { cn } from '@/lib/cn';

export interface ProcessStep {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  /** "Week 1", "2 days". */
  duration?: ReactNode;
}

export interface ProcessStepsProps {
  steps: readonly ProcessStep[];
  title?: ReactNode;
  eyebrow?: ReactNode;
  intro?: ReactNode;
  index?: number;
  className?: string;
}

/** How the work goes, in numbered steps: a row from `lg`, a column below it. */
export function ProcessSteps({
  steps,
  title,
  eyebrow,
  intro,
  index,
  className,
}: ProcessStepsProps) {
  return (
    <section className={cn('w-process-steps', className)}>
      {title != null ? (
        <SectionHeader title={title} label={eyebrow} intro={intro} index={index} />
      ) : undefined}
      <ol className="w-process-steps__list">
        {steps.map((step, position) => (
          <li key={step.id} className="w-process-steps__step">
            <Index value={position + 1} />
            <Heading level={title != null ? 3 : 2} variant="heading-sm">
              {step.title}
            </Heading>
            {step.duration != null ? (
              <Text as="div" variant="meta" tone="secondary">
                {step.duration}
              </Text>
            ) : undefined}
            {step.description != null ? (
              <Text as="div" tone="secondary">
                {step.description}
              </Text>
            ) : undefined}
          </li>
        ))}
      </ol>
    </section>
  );
}
