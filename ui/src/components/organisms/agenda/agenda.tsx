import type { ReactNode } from 'react';
import { Heading, Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type AgendaTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface AgendaItem {
  id: string;
  title: ReactNode;
  /** Shown time ("10:30"), or "All day". */
  time?: ReactNode;
  dateTime?: string;
  description?: ReactNode;
  /** Contact, channel or stage. */
  meta?: ReactNode;
  /** Overdue follow-ups take `danger`, done ones `success`. */
  tone?: AgendaTone;
  /** Badge with the state ("Overdue"). */
  status?: ReactNode;
  actions?: ReactNode;
}

export interface AgendaDay {
  id: string;
  /** "Today", "Thursday 12". */
  label: ReactNode;
  dateTime?: string;
  items: readonly AgendaItem[];
  /** Shown when the day has nothing ("No follow-ups"). */
  empty?: ReactNode;
}

export interface AgendaProps {
  /** Names the agenda ("Follow-ups this week"). */
  label: string;
  days: readonly AgendaDay[];
  /** Level of the day headings (default 3). */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** What is due, grouped by day: follow-ups, calls, deliveries. */
export function Agenda({ label, days, headingLevel = 3, className }: AgendaProps) {
  return (
    <section aria-label={label} className={cn('w-agenda', className)}>
      {days.map((day) => (
        <section key={day.id} className="w-agenda__day">
          <Heading
            level={headingLevel}
            variant="label-md"
            tone="secondary"
            className="w-agenda__label"
          >
            {day.dateTime != null ? <time dateTime={day.dateTime}>{day.label}</time> : day.label}
          </Heading>
          {day.items.length === 0 ? (
            <Text variant="body-sm" tone="secondary">
              {day.empty}
            </Text>
          ) : (
            <ul className="w-agenda__list">
              {day.items.map((item) => (
                <li
                  key={item.id}
                  className={cn('w-agenda__item', `w-agenda__item--${item.tone ?? 'neutral'}`)}
                >
                  <time
                    className="w-agenda__time w-text--meta w-tone--secondary"
                    dateTime={item.dateTime}
                  >
                    {item.time}
                  </time>
                  <div className="w-agenda__body">
                    <div className="w-agenda__head">
                      <Text as="span" variant="label-md">
                        {item.title}
                      </Text>
                      {item.status}
                    </div>
                    {item.meta != null ? (
                      <Text as="div" variant="caption" tone="secondary">
                        {item.meta}
                      </Text>
                    ) : undefined}
                    {item.description != null ? (
                      <Text as="div" variant="body-sm">
                        {item.description}
                      </Text>
                    ) : undefined}
                  </div>
                  {item.actions != null ? (
                    <div className="w-agenda__actions">{item.actions}</div>
                  ) : undefined}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </section>
  );
}
