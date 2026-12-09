'use client';

import { useEffect, useState } from 'react';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { cn } from '@/lib/cn';

export interface ReadingProgressProps {
  /** Accessible name ("Reading progress"). */
  label: string;
  /** Id of the element whose reading is measured; the whole page when absent. */
  targetId?: string;
  className?: string;
}

/** A bar fixed to the top of the viewport that fills as the reader scrolls the article. */
export function ReadingProgress({ label, targetId, className }: ReadingProgressProps) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const target = targetId != null ? document.getElementById(targetId) : null;
      const view = window.innerHeight;
      if (target != null) {
        const box = target.getBoundingClientRect();
        const span = box.height - view;
        setValue(span <= 0 ? (box.top <= 0 ? 100 : 0) : (-box.top / span) * 100);
      } else {
        const span = document.documentElement.scrollHeight - view;
        setValue(span <= 0 ? 100 : (window.scrollY / span) * 100);
      }
    };
    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, [targetId]);

  return (
    <div className={cn('w-reading-progress', className)}>
      <ProgressBar value={value} label={label} />
    </div>
  );
}
