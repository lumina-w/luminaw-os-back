import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  Button,
  Checkbox,
  ChoiceChip,
  DropdownMenu,
  FilterChip,
  IconButton,
  Input,
  Radio,
  Select,
  Slider,
  Switch,
  Tabs,
  Textarea,
  Tooltip,
} from '@/.';

describe('disabled controls with a reason', () => {
  it('keeps a disabled button focusable, blocks its click and describes why', async () => {
    const onClick = vi.fn();
    render(
      <Button
        disabled
        disabledReason="Complete the form first"
        icon="paper-plane-tilt"
        onClick={onClick}
      >
        Send
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Send' });
    expect(button).not.toBeDisabled();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAccessibleDescription('Complete the form first');
    await userEvent.tab();
    expect(button).toHaveFocus();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('blocks the click of a disabled link and keeps it reachable', async () => {
    const onClick = vi.fn();
    render(
      <IconButton
        disabled
        disabledReason="Sign in to share"
        href="/share"
        icon="share-network"
        label="Share"
        onClick={onClick}
      />,
    );
    const link = screen.getByRole('link', { name: 'Share' });
    expect(link).not.toHaveAttribute('href');
    expect(link).toHaveAttribute('tabindex', '0');
    expect(link).toHaveAccessibleDescription('Sign in to share');
    await userEvent.click(link);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders no tooltip while enabled', () => {
    const { container } = render(
      <Button disabledReason="Not used" icon="check">
        Save
      </Button>,
    );
    expect(container.querySelector('.w-tooltip')).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' })).not.toHaveAttribute('aria-describedby');
  });

  it('blocks a disabled filter chip', async () => {
    const onClick = vi.fn();
    render(
      <FilterChip disabled disabledReason="No posts yet" onClick={onClick} selected={false}>
        Design
      </FilterChip>,
    );
    const chip = screen.getByRole('button', { name: 'Design' });
    await userEvent.click(chip);
    expect(onClick).not.toHaveBeenCalled();
    expect(chip).toHaveAccessibleDescription('No posts yet');
  });

  it('adds the reason to the field description of inputs', () => {
    render(
      <>
        <p id="help">Shown on invoices</p>
        <Input
          aria-describedby="help"
          aria-label="Company"
          disabled
          disabledReason="Set by your account"
        />
        <Textarea aria-label="Notes" disabled disabledReason="Locked after sending" />
        <Slider aria-label="Volume" disabled disabledReason="Muted by the system" />
      </>,
    );
    expect(screen.getByRole('textbox', { name: 'Company' })).toHaveAccessibleDescription(
      'Shown on invoices Set by your account',
    );
    expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveAccessibleDescription(
      'Locked after sending',
    );
    expect(screen.getByRole('slider', { name: 'Volume' })).toHaveAccessibleDescription(
      'Muted by the system',
    );
    expect(screen.getByRole('textbox', { name: 'Company' }).closest('.w-tooltip')).toHaveClass(
      'w-tooltip--block',
    );
    expect(screen.getByText('Set by your account')).toHaveAttribute('role', 'tooltip');
  });

  it('describes the input inside labelled controls', () => {
    render(
      <>
        <Checkbox disabled disabledReason="Required by the terms">
          Terms
        </Checkbox>
        <Radio disabled disabledReason="Not open yet" name="stage">
          Launch
        </Radio>
        <Switch disabled disabledReason="Coming soon">
          Beta
        </Switch>
        <ChoiceChip disabled disabledReason="Not in your region" name="budget" value="x">
          Large
        </ChoiceChip>
      </>,
    );
    expect(screen.getByRole('checkbox', { name: 'Terms' })).toHaveAccessibleDescription(
      'Required by the terms',
    );
    expect(screen.getByRole('radio', { name: 'Launch' })).toHaveAccessibleDescription(
      'Not open yet',
    );
    expect(screen.getByRole('switch', { name: 'Beta' })).toHaveAccessibleDescription('Coming soon');
    expect(screen.getByRole('radio', { name: 'Large' })).toHaveAccessibleDescription(
      'Not in your region',
    );
  });

  it('describes a disabled select and its disabled options', async () => {
    const { rerender } = render(
      <Select
        aria-label="Plan"
        emptyText="No plans available"
        options={[
          { value: 'a', label: 'Basic' },
          { value: 'b', label: 'Pro', disabled: true, disabledReason: 'Not in your plan' },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('combobox', { name: 'Plan' }));
    expect(screen.getByRole('option', { name: 'Pro' })).toHaveAccessibleDescription(
      'Not in your plan',
    );
    rerender(
      <Select
        aria-label="Plan"
        disabled
        name="plan"
        disabledReason="Locked after checkout"
        emptyText="No plans available"
        options={[{ value: 'a', label: 'Basic' }]}
      />,
    );
    expect(screen.getByRole('combobox', { name: 'Plan' })).toHaveAccessibleDescription(
      'Locked after checkout',
    );
    expect(document.querySelector('input[name="plan"]')).toBeDisabled();
  });

  it('describes disabled tabs and menu items', async () => {
    render(
      <>
        <Tabs
          items={[
            { value: 'a', label: 'Profile', icon: 'user', content: 'P' },
            {
              value: 'b',
              label: 'Billing',
              icon: 'user',
              content: 'B',
              disabled: true,
              disabledReason: 'Owners only',
            },
          ]}
          label="Settings"
        />
        <DropdownMenu
          icon="check"
          items={[
            { label: 'Edit' },
            { label: 'Share', disabled: true, disabledReason: 'Publish first' },
          ]}
          label="Actions"
        />
      </>,
    );
    const billing = screen.getByRole('tab', { name: 'Billing' });
    expect(billing).toHaveAccessibleDescription('Owners only');
    expect(billing.closest('.w-tooltip')).toHaveClass('w-tooltip--fixed');
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
    expect(screen.getByRole('menuitem', { name: 'Share' })).toHaveAccessibleDescription(
      'Publish first',
    );
  });
});

describe('Tooltip', () => {
  it('keeps the describedby of its trigger', () => {
    render(
      <>
        <p id="own">Own</p>
        <Tooltip content="Extra">
          <button aria-describedby="own" type="button">
            Go
          </button>
        </Tooltip>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Go' })).toHaveAccessibleDescription('Own Extra');
  });

  it('places a fixed bubble from the trigger rectangle', () => {
    render(
      <Tooltip content="Hint" strategy="fixed">
        <button type="button">Go</button>
      </Tooltip>,
    );
    const wrapper = screen.getByRole('button', { name: 'Go' }).parentElement!;
    wrapper.getBoundingClientRect = () =>
      ({ left: 10, width: 40, top: 100, bottom: 130 }) as DOMRect;
    fireEvent.pointerEnter(wrapper);
    expect(wrapper.style.getPropertyValue('--_tooltip-x')).toBe('30px');
    expect(wrapper.style.getPropertyValue('--_tooltip-y')).toBe('100px');
  });
});
