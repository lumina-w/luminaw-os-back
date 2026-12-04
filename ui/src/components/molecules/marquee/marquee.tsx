import { useState } from 'react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/atoms/button/button';

export interface MarqueeProps {
  items: readonly string[];
  label: string;
  pauseLabel?: string;
  playLabel?: string;
  className?: string;
}
/** Repeating decorative text with reduced-motion support. */
export function Marquee({
  items,
  label,
  pauseLabel = 'Pause',
  playLabel = 'Play',
  className,
}: MarqueeProps) {
  const [paused, setPaused] = useState(false);
  return (
    <div className={cn('w-marquee', className)}>
      <Button variant="tertiary" onClick={() => setPaused((value) => !value)}>
        {paused ? playLabel : pauseLabel}
      </Button>
      <div className="w-marquee__viewport" aria-label={label}>
        <div className="w-marquee__track" data-paused={paused || undefined}>
          <ul>
            {items.map((item, i) => (
              <li key={`${i}-${item}`}>{item}</li>
            ))}
          </ul>
          <ul aria-hidden="true">
            {items.map((item, i) => (
              <li key={`${i}-${item}`}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
