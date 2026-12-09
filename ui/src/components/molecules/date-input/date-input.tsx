'use client';

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import type { DisabledState } from '@/lib/disabled';
import { useDisabledHint } from '@/components/atoms/form/form';
import { Icon } from '@/components/atoms/icon/icon';
import { IconButton } from '@/components/atoms/button/button';
import { DisabledReason } from '@/components/atoms/tooltip/tooltip';

export type DateInputLabels = {
  /** Name of the button that opens the calendar ("Choose date"). */
  open: string;
  previousMonth: string;
  nextMonth: string;
};

export type DateInputProps = DisabledState & {
  /** `YYYY-MM-DD`, or an empty string for no date. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Earliest and latest days that can be chosen, `YYYY-MM-DD`. */
  min?: string;
  max?: string;
  /** BCP 47 locale for the month, weekday and date text ("es-CO", "en-US"). */
  locale: string;
  /** 0 for Sunday, 1 for Monday. */
  weekStartsOn?: 0 | 1;
  labels: DateInputLabels;
  /** Text shown until a date is chosen. */
  placeholder?: string;
  /** Submits the value with a form through a hidden input. */
  name?: string;
  id?: string;
  required?: boolean;
  invalid?: boolean;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  className?: string;
};

type Day = { year: number; month: number; day: number };

const pad = (n: number) => String(n).padStart(2, '0');
const toIso = ({ year, month, day }: Day) => `${year}-${pad(month + 1)}-${pad(day)}`;

function parse(value: string | undefined): Day | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return null;
  const date = new Date(Date.UTC(+match[1]!, +match[2]! - 1, +match[3]!));
  if (date.getUTCDate() !== +match[3]!) return null;
  return { year: date.getUTCFullYear(), month: date.getUTCMonth(), day: date.getUTCDate() };
}

function shift(base: Day, days: number): Day {
  const date = new Date(Date.UTC(base.year, base.month, base.day + days));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth(), day: date.getUTCDate() };
}

function shiftMonth(base: Day, months: number): Day {
  const first = new Date(Date.UTC(base.year, base.month + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return {
    year: first.getUTCFullYear(),
    month: first.getUTCMonth(),
    day: Math.min(base.day, last),
  };
}

const utc = (day: Day) => new Date(Date.UTC(day.year, day.month, day.day));

/**
 * Date field with a styled calendar that opens below it (never the browser's own picker). The
 * calendar fades and slides, and works with arrows (day and week), Page Up and Page Down
 * (month), Home and End (week), Enter, Space and Escape.
 */
export function DateInput({
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  locale,
  weekStartsOn = 1,
  labels,
  placeholder,
  name,
  id,
  required,
  invalid,
  disabled,
  disabledReason,
  className,
  ...aria
}: DateInputProps) {
  const hint = useDisabledHint(disabled, disabledReason, aria['aria-describedby']);
  const autoId = useId();
  const controlId = id ?? `${autoId}-control`;
  const panelId = `${autoId}-calendar`;
  const titleId = `${autoId}-title`;
  const [internal, setInternal] = useState(defaultValue ?? '');
  const current = value !== undefined ? value : internal;
  const selected = parse(current);
  const lower = parse(min);
  const upper = parse(max);
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<Day>(() => selected ?? today());
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLTableElement>(null);

  const formats = useMemo(
    () => ({
      value: new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }),
      full: new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' }),
      month: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }),
      weekday: new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }),
      weekdayLong: new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }),
    }),
    [locale],
  );

  const outside = (day: Day) =>
    (lower !== null && utc(day) < utc(lower)) || (upper !== null && utc(day) > utc(upper));

  const openCalendar = () => {
    setFocus(selected ?? clamp(today()));
    setOpen(true);
  };

  function clamp(day: Day) {
    if (lower && utc(day) < utc(lower)) return lower;
    if (upper && utc(day) > utc(upper)) return upper;
    return day;
  }

  const choose = (day: Day) => {
    if (outside(day)) return;
    const next = toIso(day);
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
    setOpen(false);
    trigger.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  useEffect(() => {
    if (open) grid.current?.querySelector<HTMLButtonElement>('[data-focus]')?.focus();
  }, [open, focus]);

  const onDayKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const weekday = (utc(focus).getUTCDay() - weekStartsOn + 7) % 7;
    const moves: Record<string, () => Day> = {
      ArrowLeft: () => shift(focus, -1),
      ArrowRight: () => shift(focus, 1),
      ArrowUp: () => shift(focus, -7),
      ArrowDown: () => shift(focus, 7),
      PageUp: () => shiftMonth(focus, -1),
      PageDown: () => shiftMonth(focus, 1),
      Home: () => shift(focus, -weekday),
      End: () => shift(focus, 6 - weekday),
    };
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(focus);
      return;
    }
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      setFocus(clamp(move()));
    }
  };

  const first = { year: focus.year, month: focus.month, day: 1 };
  const lead = (utc(first).getUTCDay() - weekStartsOn + 7) % 7;
  const start = shift(first, -lead);
  const weeks = Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => shift(start, week * 7 + day)),
  );
  const todayIso = toIso(today());

  return (
    <DisabledReason block persistent id={hint.hint} reason={disabledReason}>
      <div className={cn('w-date-input', className)} ref={root}>
        <button
          aria-controls={panelId}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-invalid={invalid || undefined}
          aria-required={required || undefined}
          className={cn(
            'w-input',
            'w-date-input__button',
            !selected && 'w-date-input__button--placeholder',
          )}
          disabled={disabled}
          id={controlId}
          onClick={() => (open ? setOpen(false) : openCalendar())}
          onKeyDown={(event) => {
            if (
              !open &&
              (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ')
            ) {
              event.preventDefault();
              openCalendar();
            }
          }}
          ref={trigger}
          role="combobox"
          type="button"
          {...aria}
          aria-describedby={hint.describedBy}
        >
          <span className="w-date-input__value">
            {selected ? formats.value.format(utc(selected)) : placeholder}
          </span>
          <Icon
            className="w-date-input__icon"
            name="calendar-blank"
            size="sm"
            label={labels.open}
          />
        </button>
        <div
          aria-labelledby={titleId}
          aria-modal="false"
          className="w-date-input__panel"
          data-open={open || undefined}
          id={panelId}
          role="dialog"
        >
          <div className="w-date-input__header">
            <IconButton
              icon="caret-left"
              label={labels.previousMonth}
              onClick={() => setFocus(shiftMonth(focus, -1))}
            />
            <span aria-live="polite" className="w-date-input__title" id={titleId}>
              {formats.month.format(utc(first))}
            </span>
            <IconButton
              icon="caret-right"
              label={labels.nextMonth}
              onClick={() => setFocus(shiftMonth(focus, 1))}
            />
          </div>
          <table aria-labelledby={titleId} className="w-date-input__grid" ref={grid}>
            <thead>
              <tr>
                {weeks[0]!.map((day) => (
                  <th abbr={formats.weekdayLong.format(utc(day))} key={toIso(day)} scope="col">
                    {formats.weekday.format(utc(day))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={toIso(week[0]!)}>
                  {week.map((day) => {
                    const iso = toIso(day);
                    const isFocus = iso === toIso(focus);
                    const isSelected = selected !== null && iso === toIso(selected);
                    const unavailable = outside(day);
                    return (
                      <td key={iso}>
                        <button
                          aria-current={iso === todayIso ? 'date' : undefined}
                          aria-disabled={unavailable || undefined}
                          aria-label={formats.full.format(utc(day))}
                          aria-pressed={isSelected}
                          className={cn(
                            'w-date-input__day',
                            day.month !== focus.month && 'w-date-input__day--other',
                          )}
                          data-focus={isFocus || undefined}
                          onClick={() => choose(day)}
                          onKeyDown={onDayKeyDown}
                          tabIndex={open && isFocus ? 0 : -1}
                          type="button"
                        >
                          {day.day}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {name && <input disabled={disabled} name={name} type="hidden" value={current} />}
      </div>
    </DisabledReason>
  );
}

function today(): Day {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
}
