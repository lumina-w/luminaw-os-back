import type { ReactNode } from 'react';
import { Heading, Text } from '@/components/atoms/text/text';
import { Button } from '@/components/atoms/button/button';
import { cn } from '@/lib/cn';

export interface NotFoundProps {
  brand: ReactNode;
  title: string;
  description: string;
  homeLabel: string;
  homeHref?: string;
  variant?: 'wavival' | 'lumina';
  className?: string;
}

export function NotFound({
  brand,
  title,
  description,
  homeLabel,
  homeHref = '/',
  variant = 'lumina',
  className,
}: NotFoundProps) {
  return (
    <main className={cn('w-not-found', `w-not-found--${variant}`, className)}>
      <div className="w-not-found__brand w-not-found__brand--prominent">{brand}</div>
      <Text as="p" variant="heading-sm" className="w-not-found__code">
        404
      </Text>
      <Heading level={1} variant="display-md">
        {title}
      </Heading>
      <Text as="p" variant="body-lg">
        {description}
      </Text>
      <Button href={homeHref} variant="primary" icon="arrow-left">
        {homeLabel}
      </Button>
    </main>
  );
}
