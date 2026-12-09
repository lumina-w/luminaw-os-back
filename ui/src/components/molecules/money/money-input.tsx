'use client';

import { useState, type ChangeEvent, type InputHTMLAttributes } from 'react';
import { Input } from '@/components/atoms/form/form';
import { Select } from '@/components/atoms/select/select';
import { Text } from '@/components/atoms/text/text';
import { formatMoney, type MoneyAmount } from '@/components/molecules/money/money';
import { cn } from '@/lib/cn';
import type { DisabledState } from '@/lib/disabled';

export type MoneyInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'defaultValue' | 'onChange' | 'type' | 'disabled'
> &
  DisabledState & {
    invalid?: boolean;
    /** The amount, or undefined while empty. */
    value?: number;
    onValueChange?: (value: number | undefined) => void;
    currency: string;
    /** Currencies to choose from; without them the code is shown as text. */
    currencies?: readonly string[];
    onCurrencyChange?: (currency: string) => void;
    /** Accessible name of the currency picker ("Currency"). */
    currencyLabel?: string;
    locale: string;
    /** Shows the amount converted at a rate under the input ("≈ $12 USD at the rate of the day"). */
    conversion?: { rate: number; currency: string; note?: string };
  };

function separators(locale: string) {
  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
  return {
    group: parts.find((part) => part.type === 'group')?.value ?? ',',
    decimal: parts.find((part) => part.type === 'decimal')?.value ?? '.',
  };
}

/** Reads what a person typed in a locale ("1.250.000,5" in es-CO) as a number. */
export function parseMoney(text: string, locale: string): number | undefined {
  const { group, decimal } = separators(locale);
  const clean = text
    .split(group)
    .join('')
    .replace(decimal, '.')
    .replace(/[^\d.-]/g, '');
  if (clean === '' || clean === '-' || clean === '.') return undefined;
  const value = Number(clean);
  return Number.isFinite(value) ? value : undefined;
}

function display(value: number | undefined, locale: string, currency: string) {
  if (value === undefined) return '';
  const whole = currency === 'COP';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(value);
}

/**
 * An amount field: types freely, formats with the locale's separators on blur, keeps a number,
 * and can pick the currency and show the converted amount.
 */
export function MoneyInput({
  value,
  onValueChange,
  currency,
  currencies,
  onCurrencyChange,
  currencyLabel,
  locale,
  conversion,
  className,
  onBlur,
  onFocus,
  disabled,
  disabledReason,
  ...props
}: MoneyInputProps) {
  const [text, setText] = useState<string>();
  const shown = text ?? display(value, locale, currency);

  function change(event: ChangeEvent<HTMLInputElement>) {
    setText(event.target.value);
    onValueChange?.(parseMoney(event.target.value, locale));
  }

  const converted =
    conversion && value !== undefined
      ? formatMoney(
          { amount: value * conversion.rate, currency: conversion.currency } satisfies MoneyAmount,
          locale,
        )
      : undefined;

  return (
    <div className={cn('w-money-input', className)}>
      <div className="w-money-input__row">
        {currencies && currencies.length > 1 ? (
          <Select
            aria-label={currencyLabel}
            className="w-money-input__currency"
            emptyText=""
            options={currencies.map((code) => ({ value: code, label: code }))}
            value={currency}
            onValueChange={onCurrencyChange}
          />
        ) : (
          <span className="w-money-input__code" aria-hidden="true">
            {currency}
          </span>
        )}
        <Input
          {...props}
          disabled={disabled ?? false}
          disabledReason={disabledReason ?? ''}
          inputMode="decimal"
          autoComplete="off"
          value={shown}
          onChange={change}
          onFocus={onFocus}
          onBlur={(event) => {
            setText(undefined);
            onBlur?.(event);
          }}
        />
      </div>
      {converted && conversion && (
        <Text variant="caption" tone="secondary" aria-live="polite">
          ≈ {converted} {conversion.currency}
          {conversion.note && ` · ${conversion.note}`}
        </Text>
      )}
    </div>
  );
}
