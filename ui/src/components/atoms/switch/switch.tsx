import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { DisabledState } from '@/lib/disabled';
import { useDisabledHint } from '@/components/atoms/form/form';
import { DisabledReason } from '@/components/atoms/tooltip/tooltip';

export type SwitchProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'role' | 'disabled'
> &
  DisabledState & {
    /** Names the setting ("Email notifications"); the switch itself reports on or off. */
    children: ReactNode;
  };

/**
 * On and off setting that applies at once (notifications, autosave). Use a Checkbox instead
 * when the choice is only saved after a form is sent.
 */
export function Switch({ children, className, disabled, disabledReason, ...props }: SwitchProps) {
  const hint = useDisabledHint(disabled, disabledReason, props['aria-describedby']);
  return (
    <DisabledReason persistent id={hint.hint} reason={disabledReason}>
      <label className={cn('w-switch', className)}>
        <span>{children}</span>
        <input
          className="w-switch__control"
          disabled={disabled}
          role="switch"
          type="checkbox"
          {...props}
          aria-describedby={hint.describedBy}
        />
      </label>
    </DisabledReason>
  );
}
