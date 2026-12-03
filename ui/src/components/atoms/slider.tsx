import { useState, type ChangeEvent, type CSSProperties, type InputHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export interface SliderProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'defaultValue'
> {
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  onValueChange?: (value: number) => void;
  /** Spoken and shown value when the number alone is unclear ("3 pages", "COP 2.000.000"). */
  formatValue?: (value: number) => string;
  /** Prints the current value at the end of the track. */
  showValue?: boolean;
}

/** Range input on the brand track: budgets, quantities, filters by amount. */
export function Slider({
  value,
  defaultValue,
  min = 0,
  max = 100,
  onValueChange,
  onChange,
  formatValue,
  showValue = false,
  className,
  ...props
}: SliderProps) {
  const [internal, setInternal] = useState(defaultValue ?? min);
  const current = value ?? internal;
  const fill = max > min ? ((current - min) / (max - min)) * 100 : 0;
  const text = formatValue?.(current);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const next = Number(event.target.value);
    setInternal(next);
    onValueChange?.(next);
    onChange?.(event);
  }

  return (
    <span className={cn('w-slider', className)}>
      <input
        aria-valuetext={text}
        className="w-slider__control"
        max={max}
        min={min}
        onChange={handleChange}
        style={{ '--_fill': `${fill}%` } as CSSProperties}
        type="range"
        value={current}
        {...props}
      />
      {showValue && (
        <span aria-hidden="true" className="w-slider__value">
          {text ?? current}
        </span>
      )}
    </span>
  );
}
