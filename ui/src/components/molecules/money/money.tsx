import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface MoneyAmount {
  amount: number;
  /** ISO 4217 code: COP, USD. */
  currency: string;
}

/** Formats an amount in its currency for a locale; COP shows no decimals. */
export function formatMoney({ amount, currency }: MoneyAmount, locale: string): string {
  const whole = currency === 'COP' || currency === 'CLP' || currency === 'JPY';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    currencyDisplay: 'symbol',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(amount);
}

/** Converts an amount with a rate of `rate` units of `to` per unit of the amount's currency. */
export function convertMoney(value: MoneyAmount, rate: number, to: string): MoneyAmount {
  return { amount: value.amount * rate, currency: to };
}

export interface MoneyProps extends MoneyAmount {
  /** BCP 47 locale ("es-CO", "en-US"). */
  locale: string;
  /** The same amount in another currency, shown smaller after it. */
  equivalent?: MoneyAmount;
  /** Prefix of the equivalent ("≈"). */
  equivalentPrefix?: string;
  /** Colors income green and expenses red by sign. */
  signed?: boolean;
  className?: string;
}

/** An amount with its currency, and optionally its equivalent in another one. */
export function Money({
  amount,
  currency,
  locale,
  equivalent,
  equivalentPrefix = '≈',
  signed = false,
  className,
}: MoneyProps) {
  const tone = signed
    ? amount < 0
      ? 'w-money--negative'
      : amount > 0
        ? 'w-money--positive'
        : undefined
    : undefined;
  return (
    <span className={cn('w-money', tone, className)}>
      <span className="w-money__amount">
        {formatMoney({ amount, currency }, locale)}
        <span className="w-money__code"> {currency}</span>
      </span>
      {equivalent && (
        <Text as="span" variant="caption" tone="secondary" className="w-money__equivalent">
          {equivalentPrefix} {formatMoney(equivalent, locale)} {equivalent.currency}
        </Text>
      )}
    </span>
  );
}
