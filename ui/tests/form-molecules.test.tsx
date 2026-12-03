import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CodeBlock,
  DropdownMenu,
  Field,
  Input,
  SegmentedFilter,
  Toast,
  ToastRegion,
  useToasts,
} from '../src';

afterEach(() => vi.useRealTimers());

describe('Field', () => {
  it('wires the label, helper and error to the control', () => {
    render(
      <Field error="Required" helper="We reply soon" label="Email" required>
        {(control) => <Input {...control} />}
      </Field>,
    );
    const input = screen.getByRole('textbox', { name: /Email/ });
    expect(input).toBeRequired();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('We reply soon Required');
  });

  it('keeps a given id and leaves a bare control undescribed', () => {
    render(
      <Field id="name" label="Name" optionalText="Optional">
        {(control) => <Input {...control} />}
      </Field>,
    );
    const input = screen.getByRole('textbox', { name: 'Name Optional' });
    expect(input).toHaveAttribute('id', 'name');
    expect(input).not.toHaveAttribute('aria-describedby');
    expect(input).not.toHaveAttribute('aria-invalid');
  });
});

describe('DropdownMenu', () => {
  const setup = () => {
    const edit = vi.fn();
    const remove = vi.fn();
    render(
      <DropdownMenu
        align="end"
        icon="pencil-simple"
        items={[
          { label: 'Edit', icon: 'pencil-simple', onSelect: edit },
          { label: 'Share', disabled: true },
          { label: 'Profile', href: '#profile' },
          { label: 'Hidden link', href: '#off', disabled: true },
          { label: 'Delete', danger: true, onSelect: remove },
        ]}
        label="Post"
        variant="secondary"
      />,
    );
    return { edit, remove, trigger: screen.getByRole('button', { name: 'Post' }) };
  };

  it('opens on click, focuses the first item and runs it', async () => {
    const { edit, trigger } = setup();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu', { name: 'Post' })).toHaveClass('w-menu__list--end');
    await vi.waitFor(() => expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    expect(edit).toHaveBeenCalledOnce();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });

  it('moves with arrows, Home and End, skipping disabled items', async () => {
    const { remove, trigger } = setup();
    trigger.focus();
    await userEvent.keyboard('{ArrowUp}');
    const del = screen.getByRole('menuitem', { name: 'Delete' });
    await vi.waitFor(() => expect(del).toHaveFocus());
    expect(del).toHaveClass('w-menu__item--danger');
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Profile' })).toHaveAttribute('href', '#profile');
    expect(screen.getByRole('menuitem', { name: 'Profile' })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{End}');
    expect(del).toHaveFocus();
    await userEvent.keyboard('{Home}');
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveFocus();
    await userEvent.keyboard('a');
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveFocus();
    await userEvent.keyboard('{End}{Enter}');
    expect(remove).toHaveBeenCalledOnce();
    expect(screen.getByRole('menuitem', { name: 'Hidden link' })).not.toHaveAttribute('href');
  });

  it('closes with Escape, Tab, outside clicks, link items and a second click', async () => {
    const { trigger } = setup();
    trigger.focus();
    await userEvent.keyboard('{ArrowDown}');
    await vi.waitFor(() => expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveFocus());
    await userEvent.keyboard('{Escape}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();

    await userEvent.keyboard('x');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(trigger);
    await vi.waitFor(() => expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveFocus());
    await userEvent.keyboard('{Tab}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(trigger);
    fireEvent.mouseDown(screen.getByRole('menu'));
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    fireEvent.mouseDown(document.body);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Profile' }));
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(trigger);
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('uses the default ghost trigger and opens with nothing to focus', async () => {
    render(
      <DropdownMenu icon="user" items={[{ label: 'Soon', disabled: true }]} label="Account" />,
    );
    const trigger = screen.getByRole('button', { name: 'Account' });
    expect(trigger).toHaveClass('w-button--ghost');
    await userEvent.click(trigger);
    await new Promise(requestAnimationFrame);
    expect(trigger).toHaveFocus();
  });
});

describe('SegmentedFilter', () => {
  it('selects one option at a time and reports it', async () => {
    const onValueChange = vi.fn();
    render(
      <SegmentedFilter
        label="View"
        name="view"
        onValueChange={onValueChange}
        options={[
          { value: 'list', label: 'List', icon: 'list-bullets', iconOnly: true },
          { value: 'grid', label: 'Grid' },
        ]}
      />,
    );
    expect(screen.getByRole('radiogroup', { name: 'View' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'List' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Grid' }));
    expect(screen.getByRole('radio', { name: 'Grid' })).toBeChecked();
    expect(onValueChange).toHaveBeenCalledWith('grid');
    expect(screen.getByRole('radio', { name: 'Grid' })).toHaveAttribute('name', 'view');
  });

  it('follows a controlled value and starts empty without options', () => {
    const { container } = render(
      <>
        <SegmentedFilter
          label="A"
          options={[
            { value: 'x', label: 'X' },
            { value: 'y', label: 'Y' },
          ]}
          value="y"
        />
        <SegmentedFilter label="B" options={[]} />
      </>,
    );
    expect(screen.getByRole('radio', { name: 'Y' })).toBeChecked();
    expect(container.querySelectorAll('.w-segmented')).toHaveLength(2);
  });
});

describe('Toast', () => {
  it('leaves on its own after its duration and pauses while hovered or focused', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const { container } = render(<Toast onClose={onClose} title="Saved" tone="success" />);
    const toast = container.querySelector('.w-toast')!;
    act(() => vi.advanceTimersByTime(3000));
    fireEvent.mouseEnter(toast);
    act(() => vi.advanceTimersByTime(10000));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.focusIn(toast);
    fireEvent.mouseLeave(toast);
    fireEvent.focusOut(toast);
    act(() => vi.advanceTimersByTime(5000));
    expect(toast).toHaveAttribute('data-leaving');
    act(() => vi.advanceTimersByTime(200));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('does not resume while the pointer is still over it', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const { container } = render(<Toast onClose={onClose} title="Saved" />);
    const toast = container.querySelector('.w-toast')!;
    const matches = vi.spyOn(toast, 'matches').mockReturnValue(true);
    fireEvent.focusIn(toast);
    fireEvent.focusOut(toast);
    act(() => vi.advanceTimersByTime(20000));
    expect(onClose).not.toHaveBeenCalled();
    matches.mockRestore();
  });

  it('keeps danger toasts until closed and announces them', async () => {
    const onClose = vi.fn();
    render(
      <Toast closeLabel="Cerrar" onClose={onClose} title="Not sent" tone="danger">
        Try again.
      </Toast>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Not sent');
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('stacks toasts in a polite region driven by useToasts', async () => {
    function Demo() {
      const { toasts, show, dismiss } = useToasts();
      return (
        <>
          <button onClick={() => show({ title: 'Copied', duration: 0 })} type="button">
            Show
          </button>
          <ToastRegion onDismiss={dismiss} toasts={toasts} />
        </>
      );
    }
    render(<Demo />);
    await userEvent.click(screen.getByRole('button', { name: 'Show' }));
    await userEvent.click(screen.getByRole('button', { name: 'Show' }));
    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(screen.getAllByText('Copied')).toHaveLength(2);
    await userEvent.click(screen.getAllByRole('button', { name: 'Close' })[0]!);
    await vi.waitFor(() => expect(screen.getAllByText('Copied')).toHaveLength(1));
  });
});

describe('CodeBlock copy', () => {
  it('copies the code and names the copied state for two seconds', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<CodeBlock label="bash">pnpm test</CodeBlock>);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument(),
    );
    expect(writeText).toHaveBeenCalledWith('pnpm test');
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeInTheDocument();
  });

  it('stays ready when the clipboard refuses, and can hide the button', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { container } = render(
      <>
        <CodeBlock>ls</CodeBlock>
        <CodeBlock copyable={false}>pwd</CodeBlock>
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Copy code' }));
    expect(writeText).toHaveBeenCalledWith('ls');
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeInTheDocument();
    expect(container.querySelectorAll('.w-code-block__header')).toHaveLength(1);
  });
});
