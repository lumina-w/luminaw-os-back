import { cn } from '@/lib/cn';

export interface MarqueeProps {
  items: readonly string[];
  label: string;
  className?: string;
}
/** Repeating decorative text; it stands still when reduced motion is requested. */
export function Marquee({ items, label, className }: MarqueeProps) {
  return (
    <div className={cn('w-marquee', className)}>
      <div className="w-marquee__viewport" aria-label={label}>
        <div className="w-marquee__track">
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
