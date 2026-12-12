import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Field } from '@/components/molecules/field/field';
import { Money } from '@/components/molecules/money/money';
import { MoneyInput } from '@/components/molecules/money/money-input';
import { Modes } from '@/components/story-kit';

const meta = {
  title: 'Molecules/Money',
  component: Money,
  args: { amount: 1250000, currency: 'COP', locale: 'es-CO' },
} satisfies Meta<typeof Money>;
export default meta;
type Story = StoryObj<typeof meta>;

/** An amount, its equivalent, and signed income and expense. */
export const Default: Story = {
  render: () => (
    <Modes>
      <Money amount={1250000} currency="COP" locale="es-CO" />
      <Money
        amount={300}
        currency="USD"
        locale="es-CO"
        equivalent={{ amount: 1230000, currency: 'COP' }}
      />
      <Money amount={450000} currency="COP" locale="es-CO" signed />
      <Money amount={-120000} currency="COP" locale="es-CO" signed />
    </Modes>
  ),
};

function InputExample() {
  const [value, setValue] = useState<number | undefined>(300);
  const [currency, setCurrency] = useState('USD');
  return (
    <Field label="Monto" helper="Tasa del día: 4.100 COP por USD">
      {(control) => (
        <MoneyInput
          {...control}
          value={value}
          onValueChange={setValue}
          currency={currency}
          currencies={['USD', 'COP']}
          onCurrencyChange={setCurrency}
          currencyLabel="Moneda"
          locale="es-CO"
          conversion={
            currency === 'USD'
              ? { rate: 4100, currency: 'COP' }
              : { rate: 1 / 4100, currency: 'USD' }
          }
        />
      )}
    </Field>
  );
}

/** Types freely, formats on blur and shows the converted amount. */
export const Input: Story = {
  render: () => (
    <Modes>
      <InputExample />
    </Modes>
  ),
};
