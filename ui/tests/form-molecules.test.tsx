import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Accordion,
  CodeBlock,
  DateInput,
  Disclosure,
  DropdownMenu,
  Field,
  IconButton,
  Navbar,
  Input,
  SearchField,
  SegmentedFilter,
  Toast,
  ToastRegion,
  useToasts,
} from '@/.';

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
    const input = screen.getByRole('textbox', { name: 'Name (Optional)' });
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
          { label: 'Share', disabled: true, disabledReason: 'Publish first' },
          { label: 'Profile', href: '#profile' },
          { label: 'Hidden link', href: '#off', disabled: true, disabledReason: 'Publish first' },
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

  it('moves with arrows, Home and End, including disabled items', async () => {
    const { remove, trigger } = setup();
    trigger.focus();
    await userEvent.keyboard('{ArrowUp}');
    const del = screen.getByRole('menuitem', { name: 'Delete' });
    await vi.waitFor(() => expect(del).toHaveFocus());
    expect(del).toHaveClass('w-menu__item--danger');
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Share' })).toHaveFocus();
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

  it('focuses disabled items so their reason is available', async () => {
    render(
      <DropdownMenu
        icon="user"
        items={[{ label: 'Soon', disabled: true, disabledReason: 'Coming soon' }]}
        label="Account"
      />,
    );
    const trigger = screen.getByRole('button', { name: 'Account' });
    expect(trigger).toHaveClass('w-button--ghost');
    await userEvent.click(trigger);
    await new Promise(requestAnimationFrame);
    expect(screen.getByRole('menuitem', { name: 'Soon' })).toHaveFocus();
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
    const { container } = render(
      <Toast onClose={onClose} title="Saved">
        Your changes were saved.
      </Toast>,
    );
    const toast = container.querySelector('.w-toast')!;
    expect(toast).toHaveClass('w-toast--success');
    expect(toast).toHaveTextContent('Your changes were saved.');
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
    const { container } = render(
      <Toast onClose={onClose} title="Saved">
        Your changes were saved.
      </Toast>,
    );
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
      <Toast closeLabel="Dismiss" onClose={onClose} title="Not sent" tone="danger">
        Try again.
      </Toast>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Not sent');
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('stacks toasts in a polite region driven by useToasts', async () => {
    function Demo() {
      const { toasts, show, dismiss } = useToasts();
      return (
        <>
          <button
            onClick={() => show({ title: 'Copied', children: 'Ready to share.', duration: 0 })}
            type="button"
          >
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

describe('ToastRegion placement', () => {
  it('sits in the top corner when asked and moves into an open modal dialog', () => {
    const toasts = [
      { id: 't', tone: 'danger' as const, title: 'Not saved', children: 'Try again.' },
    ];
    const dialog = document.createElement('dialog');
    document.body.append(dialog);
    const { rerender } = render(
      <ToastRegion onDismiss={() => undefined} placement="top-end" toasts={toasts} />,
    );
    const region = () => screen.getByRole('region', { name: 'Notifications' });
    expect(region()).toHaveClass('w-toast-region--top-end');
    expect(dialog).not.toContainElement(region());
    // jsdom has no top layer: this stands in for showModal().
    vi.spyOn(dialog, 'matches').mockImplementation((selector) => selector === ':modal');
    act(() => dialog.setAttribute('open', ''));
    rerender(<ToastRegion onDismiss={() => undefined} placement="top-end" toasts={toasts} />);
    expect(dialog).toContainElement(region());
    dialog.remove();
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

describe('SearchField', () => {
  it('renders a searchbox with shortcut hint while empty and clears on click', async () => {
    const onValueChange = vi.fn();
    const onClear = vi.fn();
    render(
      <SearchField
        aria-label="Search posts"
        onClear={onClear}
        onValueChange={onValueChange}
        placeholder="Search posts"
        shortcut="/"
      />,
    );
    const input = screen.getByRole('searchbox', { name: 'Search posts' });
    expect(screen.getByText('/')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();

    await userEvent.type(input, 'tokens');
    expect(input).toHaveValue('tokens');
    expect(onValueChange).toHaveBeenLastCalledWith('tokens');
    expect(screen.queryByText('/')).not.toBeInTheDocument();

    const clearBtn = screen.getByRole('button', { name: 'Clear search' });
    await userEvent.click(clearBtn);
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(onClear).toHaveBeenCalledOnce();
    expect(onValueChange).toHaveBeenLastCalledWith('');
    expect(screen.getByText('/')).toBeInTheDocument();
  });

  it('clears on Escape and triggers onSearch on Enter', async () => {
    const onSearch = vi.fn();
    const onClear = vi.fn();
    render(
      <SearchField aria-label="Search" defaultValue="w-ui" onClear={onClear} onSearch={onSearch} />,
    );
    const input = screen.getByRole('searchbox', { name: 'Search' });
    input.focus();
    await userEvent.keyboard('{Enter}');
    expect(onSearch).toHaveBeenCalledWith('w-ui');

    await userEvent.keyboard('{Escape}');
    expect(input).toHaveValue('');
    expect(onClear).toHaveBeenCalledOnce();
  });

  it('respects controlled value and integrates with Field', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <Field error="Too short" label="Filter">
        {(control) => <SearchField {...control} onChange={onChange} value="a" />}
      </Field>,
    );
    const input = screen.getByRole('searchbox', { name: 'Filter' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Too short');

    rerender(
      <Field label="Filter">
        {(control) => <SearchField {...control} onChange={onChange} readOnly value="locked" />}
      </Field>,
    );
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
  });
});

describe('Disclosure and Accordion', () => {
  it('toggles a disclosure panel and wires headingLevel and meta', async () => {
    const onOpenChange = vi.fn();
    render(
      <Disclosure headingLevel={3} meta="2 items" onOpenChange={onOpenChange} summary="Details">
        Panel body
      </Disclosure>,
    );
    const heading = screen.getByRole('heading', { level: 3, name: /Details/ });
    const trigger = screen.getByRole('button', { name: /Details/ });
    expect(heading).toContainElement(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Panel body').closest('[role="region"]')).toHaveAttribute('inert');
    expect(screen.getByText('2 items')).toBeInTheDocument();

    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.getByText('Panel body').closest('[role="region"]')).not.toHaveAttribute('inert');
    expect(screen.getByRole('region', { name: /Details/ })).toHaveAttribute('data-open', 'true');
  });

  it('closes siblings in single Accordion mode and supports multiple mode', async () => {
    const items = [
      { id: 'one', summary: 'First', content: 'Body one' },
      { id: 'two', summary: 'Second', content: 'Body two' },
    ];
    const { rerender } = render(<Accordion defaultValue="one" items={items} />);
    const first = screen.getByRole('button', { name: 'First' });
    const second = screen.getByRole('button', { name: 'Second' });
    expect(first).toHaveAttribute('aria-expanded', 'true');
    expect(second).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(second);
    expect(first).toHaveAttribute('aria-expanded', 'false');
    expect(second).toHaveAttribute('aria-expanded', 'true');

    rerender(<Accordion defaultValue={['one']} items={items} multiple />);
    expect(second).toHaveAttribute('aria-expanded', 'true');
  });

  it('moves focus across accordion triggers with Arrow, Home and End keys', async () => {
    render(
      <Accordion
        items={[
          { id: 'a', summary: 'Alpha', content: 'A' },
          { id: 'b', summary: 'Beta', content: 'B', disabled: true },
          { id: 'c', summary: 'Gamma', content: 'C' },
        ]}
      />,
    );
    const alpha = screen.getByRole('button', { name: 'Alpha' });
    const gamma = screen.getByRole('button', { name: 'Gamma' });
    alpha.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(gamma).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    expect(alpha).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(gamma).toHaveFocus();
    await userEvent.keyboard('{Home}');
    expect(alpha).toHaveFocus();
  });
});

describe('Navbar account menu', () => {
  const props = {
    brand: <span>Brand</span>,
    links: [],
    label: 'Main',
    openLabel: 'Open menu',
    closeLabel: 'Close menu',
    language: { code: 'ES', language: 'Español', lang: 'es', onClick: () => {} },
    theme: { value: 'light' as const, label: 'Theme', onChange: () => {} },
  };

  it('replaces the CTA with a menu of profile and sign out', async () => {
    const signOut = vi.fn();
    render(
      <Navbar
        {...props}
        cta={{ href: '/contact', label: 'Contact', icon: 'envelope' }}
        account={{
          label: 'Alex Rivera',
          items: [
            { label: 'Profile', href: '/profile' },
            { label: 'Sign out', danger: true, onSelect: signOut },
          ],
        }}
      />,
    );
    expect(screen.queryByRole('link', { name: 'Contact' })).toBeNull();
    const trigger = screen.getAllByRole('button', { name: 'Alex Rivera' })[0] as HTMLElement;
    await userEvent.click(trigger);
    const menu = screen.getAllByRole('menu', { name: 'Alex Rivera' })[0];
    expect(menu).toHaveClass('w-menu__list--end');
    expect(screen.getAllByRole('menuitem', { name: 'Profile' })[0]).toHaveAttribute(
      'href',
      '/profile',
    );
    const exit = screen.getAllByRole('menuitem', { name: 'Sign out' })[0] as HTMLElement;
    expect(exit).toHaveClass('w-menu__item--danger');
    await userEvent.click(exit);
    expect(signOut).toHaveBeenCalledOnce();
  });

  it('shows the search first, then the app status', () => {
    const { container } = render(
      <Navbar
        {...props}
        status={<IconButton icon="cloud-check" label="Synced" />}
        search={<span data-testid="search" />}
        account={{ label: 'Alex Rivera', items: [] }}
      />,
    );
    const slot = container.querySelector('.w-navbar__search') as HTMLElement;
    expect(slot.firstElementChild).toBe(screen.getByTestId('search'));
    expect(slot.lastElementChild).toBe(screen.getByRole('button', { name: 'Synced' }));
  });

  it('opens the account menu from an icon button named with the account', () => {
    render(
      <Navbar
        {...props}
        account={{ label: 'Alex Rivera', items: [{ label: 'Profile', href: '/p' }] }}
      />,
    );
    const trigger = screen.getAllByRole('button', { name: 'Alex Rivera' })[0] as HTMLElement;
    expect(trigger).toHaveClass('w-icon-button');
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
  });

  it('shows no icons in links or the account menu items', async () => {
    const { container } = render(
      <Navbar
        {...props}
        links={[
          { href: '/a', label: 'A' },
          { label: 'Group', items: [{ href: '/b', label: 'B' }] },
        ]}
        account={{
          label: 'Alex Rivera',
          // A JavaScript caller can still pass icons; the navbar drops them.
          items: [{ label: 'Profile', href: '/profile', icon: 'user' } as never],
        }}
      />,
    );
    await userEvent.click(screen.getAllByRole('button', { name: 'Alex Rivera' })[0] as HTMLElement);
    for (const el of [
      ...container.querySelectorAll('.w-navbar__links, .w-navbar__account [role="menu"]'),
    ]) {
      expect(el.querySelector('svg')).toBeNull();
    }
  });

  it('shows the person with avatar, name and role when given an identity', async () => {
    const { container } = render(
      <Navbar
        {...props}
        account={{
          label: 'Account',
          identity: { name: 'Alex Rivera', detail: 'Owner', src: '/alex.webp' },
          items: [{ label: 'Profile', href: '/profile' }],
        }}
      />,
    );
    const trigger = screen.getAllByRole('button', { name: 'Alex Rivera Owner' })[0] as HTMLElement;
    expect(trigger).toHaveClass('w-menu__identity');
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(container.querySelector('.w-menu__identity img')).toHaveAttribute('src', '/alex.webp');
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('menuitem', { name: 'Profile' })[0]).toHaveAttribute(
      'href',
      '/profile',
    );
  });

  it('shows initials when the identity has no photo', () => {
    const { container } = render(
      <Navbar
        {...props}
        account={{ label: 'Account', identity: { name: 'Alex Rivera' }, items: [] }}
      />,
    );
    expect(container.querySelector('.w-menu__identity .w-avatar')).toHaveTextContent('AR');
    expect(screen.getAllByRole('button', { name: 'Alex Rivera' }).length).toBeGreaterThan(0);
  });

  it('keeps the CTA when there is no account', () => {
    render(<Navbar {...props} cta={{ href: '/contact', label: 'Contact', icon: 'envelope' }} />);
    expect(screen.getAllByRole('link', { name: 'Contact' }).length).toBeGreaterThan(0);
  });
});

describe('DateInput', () => {
  const labels = { open: 'Choose date', previousMonth: 'Previous month', nextMonth: 'Next month' };

  it('opens a styled calendar and chooses a day with the keyboard', async () => {
    const onValueChange = vi.fn();
    render(
      <DateInput
        aria-label="Due date"
        defaultValue="2026-12-15"
        labels={labels}
        locale="en-US"
        name="due"
        onValueChange={onValueChange}
      />,
    );
    const trigger = screen.getByRole('combobox', { name: /due date/i });
    expect(trigger).toHaveTextContent('Dec 15, 2026');
    await userEvent.click(trigger);
    expect(screen.getByRole('dialog')).toHaveAttribute('data-open');
    expect(screen.getByText('December 2026')).toBeInTheDocument();
    expect(document.activeElement).toHaveAccessibleName('Tuesday, December 15, 2026');
    await userEvent.keyboard('{ArrowRight}{ArrowDown}{Enter}');
    expect(onValueChange).toHaveBeenCalledWith('2026-12-23');
    expect(trigger).toHaveTextContent('Dec 23, 2026');
    expect(document.querySelector('input[name="due"]')).toHaveValue('2026-12-23');
    expect(document.activeElement).toBe(trigger);
  });

  it('moves by month and never picks a day outside min and max', async () => {
    const onValueChange = vi.fn();
    render(
      <DateInput
        aria-label="Due date"
        defaultValue="2026-12-15"
        labels={labels}
        locale="en-US"
        min="2026-12-10"
        max="2026-12-20"
        onValueChange={onValueChange}
      />,
    );
    await userEvent.click(screen.getByRole('combobox', { name: /due date/i }));
    await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByText('January 2027')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    const early = screen.getByRole('button', { name: 'Saturday, December 5, 2026' });
    expect(early).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(early);
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { hidden: true })).not.toHaveAttribute('data-open');
  });
});
