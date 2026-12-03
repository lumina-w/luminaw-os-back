import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface ChoiceChipProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  children: ReactNode;
  /** `radio` picks one in a group (budget, service); `checkbox` picks several. */
  type?: 'radio' | 'checkbox';
}

/** Form option shown as a chip; turns brand blue when chosen. Group it in a fieldset. */
export function ChoiceChip({ children, type = 'radio', className, ...props }: ChoiceChipProps) {
  return (
    <label className={cn('w-choice-chip', className)}>
      <input className="w-choice-chip__input" type={type} {...props} />
      <span>{children}</span>
    </label>
  );
}
