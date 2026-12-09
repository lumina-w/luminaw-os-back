import type { ReactNode } from 'react';
import { Badge } from '@/components/atoms/badge/badge';
import { Icon } from '@/components/atoms/icon/icon';
import { Heading, Text } from '@/components/atoms/text/text';
import { SectionHeader } from '@/components/molecules/section-header/section-header';
import { cn } from '@/lib/cn';

export interface PricingPlan {
  id: string;
  name: ReactNode;
  description?: ReactNode;
  /** The figure, usually a `Price` ("COP 450.000 / month"). */
  price: ReactNode;
  /** Under the price ("Billed yearly", "From"). */
  priceNote?: ReactNode;
  features: readonly ReactNode[];
  /** The plan's button. */
  action: ReactNode;
  /** Marks the recommended plan with a border and the badge. */
  highlighted?: boolean;
  badge?: ReactNode;
}

export interface PricingProps {
  plans: readonly PricingPlan[];
  title?: ReactNode;
  eyebrow?: ReactNode;
  intro?: ReactNode;
  /** Billing period switch or currency picker, above the plans. */
  controls?: ReactNode;
  /** Under the plans ("Prices include VAT"). */
  footnote?: ReactNode;
  className?: string;
}

/** Plans or service packages side by side, each with price, inclusions and its action. */
export function Pricing({
  plans,
  title,
  eyebrow,
  intro,
  controls,
  footnote,
  className,
}: PricingProps) {
  return (
    <section className={cn('w-pricing', className)}>
      {title != null ? <SectionHeader title={title} label={eyebrow} intro={intro} /> : undefined}
      {controls != null ? <div className="w-pricing__controls">{controls}</div> : undefined}
      <ul className="w-pricing__list">
        {plans.map((plan) => (
          <li
            key={plan.id}
            className={cn(
              'w-pricing__plan',
              plan.highlighted ? 'w-pricing__plan--highlighted' : undefined,
            )}
          >
            <div className="w-pricing__head">
              <Heading level={title != null ? 3 : 2} variant="heading-sm">
                {plan.name}
              </Heading>
              {plan.badge != null ? <Badge>{plan.badge}</Badge> : undefined}
            </div>
            {plan.description != null ? (
              <Text as="div" variant="body-sm" tone="secondary">
                {plan.description}
              </Text>
            ) : undefined}
            <div className="w-pricing__price">
              {plan.price}
              {plan.priceNote != null ? (
                <Text as="div" variant="caption" tone="secondary">
                  {plan.priceNote}
                </Text>
              ) : undefined}
            </div>
            <ul className="w-check-list">
              {plan.features.map((feature, position) => (
                <li key={position} className="w-check-list__item">
                  <Icon name="check" size="sm" className="w-check-list__icon" />
                  <Text as="span" variant="body-sm">
                    {feature}
                  </Text>
                </li>
              ))}
            </ul>
            <div className="w-pricing__action">{plan.action}</div>
          </li>
        ))}
      </ul>
      {footnote != null ? (
        <Text as="div" variant="caption" tone="secondary">
          {footnote}
        </Text>
      ) : undefined}
    </section>
  );
}
