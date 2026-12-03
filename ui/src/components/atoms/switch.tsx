import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'role'> {
  /** Names the setting ("Email notifications"); the switch itself reports on or off. */
  children: ReactNode;
}

/**
 * On and off setting that applies at once (notifications, autosave). Use a Checkbox instead
 * when the choice is only saved after a form is sent.
 */
export function Switch({ children, className, ...props }: SwitchProps) {
  return (
    <label className={cn('w-switch', className)}>
      <span>{children}</span>
      <input className="w-switch__control" role="switch" type="checkbox" {...props} />
    </label>
  );
}
