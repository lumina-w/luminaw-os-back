import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Avatar,
  AvatarUpload,
  Select,
  Checkbox,
  ErrorText,
  HelperText,
  Input,
  Kbd,
  Label,
  ProgressBar,
  Radio,
  Textarea,
  VisuallyHidden,
  initials,
  Badge,
  Button,
  Chip,
  Divider,
  Eyebrow,
  FilterChip,
  FloatingButton,
  Icon,
  Index,
  StatusBadge,
  StatusDot,
  TextLink,
  Text,
  Heading,
  textStyles,
  IconButton,
  Spinner,
  brandFiles,
  brands,
  buttonClassName,
  iconNames,
  ConfirmDialog,
  Card,
  Dialog,
  PasswordInput,
  Field,
} from '@/.';

describe('Button', () => {
  it('renders a primary large button with its icon by default', () => {
    const { container } = render(<Button icon="arrow-right">Default</Button>);
    const button = screen.getByRole('button', { name: 'Default' });
    expect(button).toHaveClass('w-button', 'w-button--primary', 'w-button--lg');
    expect(button).toHaveAttribute('type', 'button');
    expect(container.querySelector('.w-button__icon')).toBe(button.firstElementChild);
  });

  it('renders ghost compact buttons with the icon first', () => {
    render(
      <Button icon="pencil-simple" size="compact" variant="ghost">
        Edit
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Edit' });
    expect(button).toHaveClass('w-button--ghost', 'w-button--compact');
    expect(button.firstElementChild).toHaveClass('w-button__icon');
  });

  it('marks destructive buttons with the danger tone', () => {
    render(
      <>
        <Button icon="trash" tone="danger">
          Delete
        </Button>
        <Button icon="trash" tone="danger" variant="ghost">
          Remove
        </Button>
        <Button icon="arrow-right">Continue</Button>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass(
      'w-button--primary',
      'w-button--danger',
    );
    expect(screen.getByRole('button', { name: 'Remove' })).toHaveClass(
      'w-button--ghost',
      'w-button--danger',
    );
    expect(screen.getByRole('button', { name: 'Continue' })).not.toHaveClass('w-button--danger');
  });

  it('renders tertiary as text only', () => {
    const { container } = render(<Button variant="tertiary">View all</Button>);
    expect(container.querySelector('svg')).toBeNull();
  });

  it('shows the state label and blocks clicks while loading', async () => {
    const onClick = vi.fn();
    render(
      <Button
        icon="paper-plane-tilt"
        loading
        loadingLabel="Sending"
        onClick={onClick}
        variant="secondary"
      >
        Send
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Sending' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button.querySelector('.w-spinner')).not.toBeNull();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('keeps its label while loading without a state label', () => {
    render(
      <Button loading variant="tertiary">
        Load more
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Load more' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button.querySelector('svg, .w-spinner')).toBeNull();
  });

  it('renders a link with a safe rel for external targets', () => {
    render(
      <Button href="https://example.com" icon="arrow-square-out" rel="author" target="_blank">
        Site
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Site' });
    expect(link).toHaveAttribute('href', 'https://example.com');
    expect(link).toHaveAttribute('rel', 'author noopener noreferrer');
  });

  it('drops the href of a disabled link', () => {
    render(
      <Button disabled disabledReason="Nothing to open" href="/x" variant="tertiary">
        Off
      </Button>,
    );
    const link = screen.getByText('Off').closest('a');
    expect(link).not.toHaveAttribute('href');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).not.toHaveAttribute('rel');
  });

  it('exposes its class builder', () => {
    expect(buttonClassName({ variant: 'tertiary', size: 'md', className: 'x' })).toBe(
      'w-button w-button--tertiary w-button--md x',
    );
    expect(buttonClassName()).toBe('w-button w-button--primary w-button--lg');
  });
});

describe('IconButton', () => {
  it('uses the label as accessible name', () => {
    render(<IconButton icon="list" label="Menu" size="lg" />);
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveClass('w-icon-button--lg');
  });

  it('exposes a toggle with aria-pressed', () => {
    render(<IconButton icon="heart" label="Like" pressed={false} />);
    expect(screen.getByRole('button', { name: 'Like' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('names the pressed state instead of aria-pressed when given a state label', () => {
    render(<IconButton icon="bookmark-simple-fill" label="Save" pressed pressedLabel="Saved" />);
    const button = screen.getByRole('button', { name: 'Saved' });
    expect(button).not.toHaveAttribute('aria-pressed');
    expect(button).toHaveClass('w-icon-button--pressed');
  });

  it('reads the count after the label', () => {
    render(<IconButton count={12} icon="heart-fill" label="Likes" />);
    expect(screen.getByRole('button', { name: 'Likes 12' })).toHaveClass('w-icon-button--count');
  });

  it('renders a link and blocks it while loading', () => {
    render(
      <IconButton
        href="https://github.com"
        icon="logo-github"
        label="GitHub"
        loading
        target="_blank"
      />,
    );
    const link = screen.getByText('GitHub').closest('a');
    expect(link).not.toHaveAttribute('href');
    expect(link).toHaveAttribute('aria-busy', 'true');
    expect(link?.querySelector('.w-spinner')).not.toBeNull();
  });

  it('renders an external link with a safe rel', () => {
    render(
      <IconButton href="https://github.com" icon="logo-github" label="GitHub" target="_blank" />,
    );
    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    );
  });

  it('disables and marks busy while loading', () => {
    render(<IconButton icon="moon" label="Theme" loading />);
    expect(screen.getByRole('button', { name: 'Theme' })).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('Spinner', () => {
  it('is decorative without a label', () => {
    const { container } = render(<Spinner />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('announces a status with a label', () => {
    render(<Spinner label="Loading" size="lg" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
  });
});

describe('TextLink', () => {
  it('renders an inline link by default', () => {
    render(<TextLink href="/privacy">Privacy</TextLink>);
    const link = screen.getByRole('link', { name: 'Privacy' });
    expect(link).toHaveClass('w-text-link--inline');
    expect(link).not.toHaveAttribute('aria-current');
  });

  it('marks the current page in lists and secures external links', () => {
    render(
      <TextLink current href="https://x.com" target="_blank" variant="list">
        X
      </TextLink>,
    );
    const link = screen.getByRole('link', { name: 'X' });
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});

describe('Eyebrow and Index', () => {
  it('renders the eyebrow tone, rule and element', () => {
    render(
      <Eyebrow as="p" rule tone="muted">
        Services
      </Eyebrow>,
    );
    const eyebrow = screen.getByText('Services');
    expect(eyebrow.tagName).toBe('P');
    expect(eyebrow).toHaveClass('w-eyebrow--muted', 'w-eyebrow--rule');
  });

  it('renders a link eyebrow as a span by default', () => {
    render(<Eyebrow>About</Eyebrow>);
    expect(screen.getByText('About').tagName).toBe('SPAN');
  });

  it('pads the index to two digits', () => {
    render(<Index tone="muted" value={3} />);
    expect(screen.getByText('03')).toHaveClass('w-index--muted');
    render(<Index value={12} />);
    expect(screen.getByText('12')).toHaveClass('w-index--accent');
  });
});

describe('Chips', () => {
  it('renders a static chip with its count', () => {
    render(<Chip count={8}>Astro</Chip>);
    expect(screen.getByText('Astro')).toHaveTextContent('Astro 8');
  });

  it('renders a static chip without a count', () => {
    const { container } = render(<Chip>React</Chip>);
    expect(container.querySelector('.w-chip__count')).toBeNull();
  });

  it('toggles a filter chip through aria-pressed', async () => {
    const onClick = vi.fn();
    render(
      <FilterChip count={3} onClick={onClick} selected>
        Design
      </FilterChip>,
    );
    const chip = screen.getByRole('button', { name: 'Design 3' });
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(chip).toHaveAttribute('type', 'button');
    await userEvent.click(chip);
    expect(onClick).toHaveBeenCalledOnce();
    render(<FilterChip selected={false}>Code</FilterChip>);
    expect(screen.getByRole('button', { name: 'Code' })).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('Badges and status', () => {
  it('renders badge variants', () => {
    render(<Badge>New</Badge>);
    expect(screen.getByText('New')).toHaveClass('w-badge--solid');
    render(<Badge variant="outline">Tag</Badge>);
    expect(screen.getByText('Tag')).toHaveClass('w-badge--outline');
  });

  it('renders the status badge tone with a decorative dot', () => {
    render(<StatusBadge>Live</StatusBadge>);
    const badge = screen.getByText('Live');
    expect(badge).toHaveClass('w-status-badge--success');
    expect(badge.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    render(<StatusBadge tone="neutral">Draft</StatusBadge>);
    expect(screen.getByText('Draft')).toHaveClass('w-status-badge--neutral');
  });

  it('renders the status dot tone and size', () => {
    const { container } = render(
      <StatusDot size="lg" tone="warning">
        Paused
      </StatusDot>,
    );
    expect(container.querySelector('.w-status-dot')).toHaveClass(
      'w-status-dot--warning',
      'w-status-dot--lg',
    );
    const bare = render(<StatusDot />);
    expect(bare.container.querySelector('.w-status-dot')).toHaveClass('w-status-dot--success');
  });
});

describe('Divider', () => {
  it('renders a rule', () => {
    render(<Divider variant="strong" />);
    expect(screen.getByRole('separator')).toHaveClass('w-divider--strong');
  });

  it('keeps the text of a labelled divider accessible', () => {
    render(<Divider>Or</Divider>);
    expect(screen.getByText('Or')).toBeVisible();
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
  });
});

describe('FloatingButton', () => {
  it('opens its channel in a new tab with a safe rel', () => {
    render(
      <FloatingButton
        href="https://wa.me/1"
        icon="logo-whatsapp"
        label="WhatsApp"
        target="_blank"
      />,
    );
    const link = screen.getByRole('link', { name: 'WhatsApp' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('supports a secondary back-to-top link in the same tab', () => {
    render(
      <FloatingButton
        href="#top"
        icon="arrow-up"
        label="Back to top"
        target="_self"
        variant="secondary"
      />,
    );
    const link = screen.getByRole('link', { name: 'Back to top' });
    expect(link).toHaveClass('w-floating-button--secondary');
    expect(link).toHaveAttribute('href', '#top');
    expect(link).toHaveAttribute('target', '_self');
  });
});

describe('Text and Heading', () => {
  it('renders body copy in the primary tone by default', () => {
    render(<Text>Copy</Text>);
    const text = screen.getByText('Copy');
    expect(text.tagName).toBe('P');
    expect(text).toHaveClass('w-text--body-md', 'w-tone--primary');
  });

  it('renders any style, tone and element', () => {
    render(
      <Text as="span" tone="link" variant="label-md">
        Blue
      </Text>,
    );
    expect(screen.getByText('Blue')).toHaveClass('w-text--label-md', 'w-tone--link');
  });

  it('maps heading levels to a default style and allows overriding it', () => {
    render(<Heading level={2}>Section</Heading>);
    expect(screen.getByRole('heading', { level: 2 })).toHaveClass('w-text--heading-xl');
    render(
      <Heading level={1} tone="accent" variant="display-2xl">
        Hero
      </Heading>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveClass(
      'w-text--display-2xl',
      'w-tone--accent',
    );
  });

  it('lists every text style of the tokens', () => {
    const tokens = JSON.parse(
      readFileSync(resolve(__dirname, '../src/tokens/tokens.json'), 'utf8'),
    );
    expect([...textStyles]).toEqual(Object.keys(tokens.font.style));
  });
});

describe('Form controls', () => {
  it('links label and input, with required and optional markers', () => {
    render(
      <>
        <Label htmlFor="email" required>
          Email
        </Label>
        <Input id="email" required />
        <Label htmlFor="company" optionalText="Optional">
          Company
        </Label>
        <Input id="company" />
      </>,
    );
    const email = screen.getByRole('textbox', { name: 'Email' });
    expect(email).toHaveAttribute('type', 'text');
    expect(email).not.toHaveAttribute('aria-invalid');
    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('textbox', { name: 'Company (Optional)' })).toBeInTheDocument();
  });

  it('marks invalid inputs and textareas and announces the error', () => {
    render(
      <>
        <Input aria-describedby="e" aria-label="Email" invalid />
        <Textarea aria-label="Message" invalid />
        <ErrorText id="e">Enter a valid email</ErrorText>
        <HelperText id="h">We reply in one day</HelperText>
      </>,
    );
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveClass('w-textarea');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email');
    expect(screen.getByText('We reply in one day')).toHaveAttribute('id', 'h');
  });

  it('renders a textarea without error by default', () => {
    render(<Textarea aria-label="Notes" />);
    expect(screen.getByRole('textbox', { name: 'Notes' })).not.toHaveAttribute('aria-invalid');
  });

  it('renders checkboxes and radios with their text as name', async () => {
    render(
      <>
        <Checkbox invalid>Accept</Checkbox>
        <Checkbox>News</Checkbox>
        <Radio name="s">Idea</Radio>
      </>,
    );
    const accept = screen.getByRole('checkbox', { name: 'Accept' });
    expect(accept).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('checkbox', { name: 'News' })).not.toHaveAttribute('aria-invalid');
    await userEvent.click(screen.getByText('Idea'));
    expect(screen.getByRole('radio', { name: 'Idea' })).toBeChecked();
  });
});

describe('Select', () => {
  it('finds enabled options by typing and supports End when closed', async () => {
    const user = userEvent.setup();
    render(
      <Select
        aria-label="Plan"
        emptyText="No plans"
        options={[
          { value: 'basic', label: 'Basic' },
          { value: 'pro', label: 'Pro' },
        ]}
      />,
    );
    const control = screen.getByRole('combobox', { name: 'Plan' });
    control.focus();
    await user.keyboard('p{Enter}');
    expect(control).toHaveTextContent('Pro');
    await user.keyboard('{Home}');
    expect(control).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Basic' }).id,
    );
  });

  it('announces a required selection', () => {
    render(<Select aria-label="Plan" emptyText="No plans" options={[]} required />);
    expect(screen.getByRole('combobox', { name: 'Plan' })).toHaveAttribute('aria-required', 'true');
  });

  const options = [
    { value: 'a', label: 'Alpha' },
    { value: 'b', label: 'Beta', disabled: true, disabledReason: 'Not in your plan' },
    { value: 'c', label: 'Gamma' },
  ];

  it('shows the placeholder and opens on click', async () => {
    render(
      <Select
        aria-label="Plan"
        emptyText="No plans available"
        invalid
        options={options}
        placeholder="Choose"
      />,
    );
    const combobox = screen.getByRole('combobox', { name: 'Plan' });
    expect(combobox).toHaveTextContent('Choose');
    expect(combobox).toHaveAttribute('aria-invalid', 'true');
    expect(combobox).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(combobox);
    expect(combobox).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('listbox')).toHaveAttribute('data-open');
    await userEvent.click(screen.getByRole('option', { name: 'Gamma' }));
    expect(combobox).toHaveTextContent('Gamma');
    expect(combobox).toHaveAttribute('aria-expanded', 'false');
  });

  it('ignores disabled options and toggles closed on a second click', async () => {
    render(<Select aria-label="Plan" emptyText="No plans available" options={options} />);
    const combobox = screen.getByRole('combobox', { name: 'Plan' });
    await userEvent.click(combobox);
    const beta = screen.getByRole('option', { name: 'Beta' });
    await userEvent.hover(beta);
    expect(beta).toHaveClass('w-select__option--active');
    await userEvent.click(beta);
    expect(combobox).toHaveAttribute('aria-expanded', 'true');
    await userEvent.hover(screen.getByRole('option', { name: 'Gamma' }));
    expect(screen.getByRole('option', { name: 'Gamma' })).toHaveClass('w-select__option--active');
    await userEvent.click(combobox);
    expect(combobox).toHaveAttribute('aria-expanded', 'false');
  });

  it('works with the keyboard and does not select disabled options', async () => {
    const onValueChange = vi.fn();
    render(
      <form>
        <Select
          aria-label="Plan"
          emptyText="No plans available"
          name="plan"
          onValueChange={onValueChange}
          options={options}
        />
      </form>,
    );
    const combobox = screen.getByRole('combobox', { name: 'Plan' });
    combobox.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(combobox).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-0$/));
    await userEvent.keyboard('{ArrowDown}');
    expect(combobox).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-1$/));
    await userEvent.keyboard('{Enter}');
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{ArrowDown}{Home}{End}{ArrowUp}{ArrowUp}{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith('a');
    expect(document.querySelector('input[name="plan"]')).toHaveValue('a');
    await userEvent.keyboard(' ');
    expect(combobox).toHaveAttribute('aria-activedescendant', expect.stringMatching(/-0$/));
    await userEvent.keyboard('{End} ');
    expect(onValueChange).toHaveBeenLastCalledWith('c');
    await userEvent.keyboard('{ArrowUp}{x}{Escape}');
    expect(combobox).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{x}{ArrowUp}');
    expect(combobox).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{Tab}');
    expect(combobox).toHaveAttribute('aria-expanded', 'false');
  });

  it('respects a controlled value and closes on outside clicks', async () => {
    render(
      <>
        <Select
          aria-label="Plan"
          emptyText="No plans available"
          id="plan"
          options={options}
          value="c"
        />
        <button type="button">Outside</button>
      </>,
    );
    const combobox = screen.getByRole('combobox', { name: 'Plan' });
    expect(combobox).toHaveAttribute('id', 'plan');
    await userEvent.click(combobox);
    await userEvent.click(screen.getByRole('option', { name: 'Alpha' }));
    expect(combobox).toHaveTextContent('Gamma');
    await userEvent.click(combobox);
    await userEvent.click(screen.getByRole('listbox'));
    expect(combobox).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Outside' }));
    expect(combobox).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens above when there is no room below', async () => {
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ top: 700, bottom: 748 } as DOMRect);
    render(
      <Select
        aria-label="Plan"
        emptyText="No plans available"
        options={[
          { value: 'x', label: 'Only', disabled: true, disabledReason: 'Not in your plan' },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('combobox', { name: 'Plan' }));
    expect(screen.getByRole('listbox')).toHaveClass('w-select__list--above');
    await userEvent.keyboard('{ArrowDown}{Home}{End}{Enter}');
    expect(screen.getByRole('combobox', { name: 'Plan' })).not.toHaveAttribute(
      'aria-activedescendant',
    );
    rect.mockRestore();
  });
});

describe('Avatar', () => {
  it('derives initials', () => {
    expect(initials('ana maria torres')).toBe('AT');
    expect(initials('Acme')).toBe('A');
    expect(initials('  ')).toBe('');
  });

  it('renders initials as a named image', () => {
    render(<Avatar name="Ana Torres" size="xl" />);
    expect(screen.getByRole('img', { name: 'Ana Torres' })).toHaveClass('w-avatar--xl');
  });

  it('renders a photo with alt text', () => {
    render(<Avatar alt="Ana" src="/a.png" />);
    const image = screen.getByRole('img', { name: 'Ana' });
    expect(image).toHaveAttribute('src', '/a.png');
    expect(image).toHaveAttribute('width', '40');
    expect(image).toHaveAttribute('height', '40');
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).toHaveAttribute('decoding', 'async');
  });

  it('allows a custom or empty alternative text for the photo', () => {
    const { rerender } = render(<Avatar alt="Portrait of Ana at work" src="/a.png" />);
    expect(screen.getByRole('img', { name: 'Portrait of Ana at work' })).toBeInTheDocument();
    rerender(<Avatar alt="" src="/a.png" />);
    expect(document.querySelector('img')).toHaveAttribute('alt', '');
  });
});

describe('AvatarUpload', () => {
  it('opens the file selector from the button on the avatar and passes the files', () => {
    const onFiles = vi.fn();
    const { container } = render(
      <AvatarUpload name="Ana Torres" size="xl" uploadLabel="Change photo" onFiles={onFiles} />,
    );
    expect(screen.getByRole('img', { name: 'Ana Torres' })).toHaveClass('w-avatar--xl');
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const pick = vi.spyOn(input, 'click');
    fireEvent.click(screen.getByRole('button', { name: 'Change photo' }));
    expect(pick).toHaveBeenCalledOnce();
    const file = new File(['img'], 'me.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(onFiles).toHaveBeenCalledWith([file]);
  });

  it('sends files outside accept to onReject, whatever the picker allowed', () => {
    const onFiles = vi.fn();
    const onReject = vi.fn();
    const { container } = render(
      <AvatarUpload
        name="Ana"
        uploadLabel="Change photo"
        accept="image/png,image/jpeg,.webp"
        onFiles={onFiles}
        onReject={onReject}
      />,
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const shell = new File(['#!/bin/sh'], 'run.sh', { type: 'application/x-sh' });
    const php = new File(['<?php'], 'x.php', { type: 'application/x-php' });
    fireEvent.change(input, { target: { files: [shell, php] } });
    expect(onReject).toHaveBeenCalledWith([shell, php]);
    expect(onFiles).not.toHaveBeenCalled();
    const webp = new File(['img'], 'me.WEBP', { type: '' });
    fireEvent.change(input, { target: { files: [webp] } });
    expect(onFiles).toHaveBeenCalledWith([webp]);
  });

  it('ignores clicks while busy', () => {
    const { container } = render(
      <AvatarUpload name="Ana" uploadLabel="Change photo" onFiles={() => undefined} busy />,
    );
    const pick = vi.spyOn(container.querySelector('input')!, 'click');
    const button = screen.getByRole('button', { name: 'Change photo' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(button);
    expect(pick).not.toHaveBeenCalled();
  });
});

describe('Utilities', () => {
  it('clamps the progress value', () => {
    render(
      <>
        <ProgressBar label="Up" value={140} />
        <ProgressBar label="Down" value={-5} />
      </>,
    );
    expect(screen.getByRole('progressbar', { name: 'Up' })).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByRole('progressbar', { name: 'Down' })).toHaveAttribute('aria-valuenow', '0');
  });

  it('renders kbd and hidden text', () => {
    render(
      <>
        <Kbd>K</Kbd>
        <VisuallyHidden>Hidden</VisuallyHidden>
      </>,
    );
    expect(screen.getByText('K').tagName).toBe('KBD');
    expect(screen.getByText('Hidden')).toHaveClass('w-sr-only');
  });
});

describe('Icon', () => {
  it('is hidden from assistive tech when decorative', () => {
    const { container } = render(<Icon name="sun" />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('is an image with a name when labelled', () => {
    render(<Icon label="GitHub" name="logo-github" size="lg" />);
    expect(screen.getByRole('img', { name: 'GitHub' })).toHaveClass('w-icon--lg');
  });

  it('follows the icon naming rules', () => {
    for (const name of iconNames) {
      expect(name, name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(name, name).not.toMatch(/-(logo|white|blue|black|filled|off)$/);
    }
  });

  it('documents every icon in docs/icons.md', () => {
    const catalog = readFileSync(resolve(__dirname, '../docs/icons.md'), 'utf8');
    for (const name of iconNames) expect(catalog, name).toContain(`\`${name}\``);
  });

  it('ships every icon with currentColor only', () => {
    expect(iconNames.length).toBeGreaterThan(0);
    for (const name of iconNames) {
      const markup = renderToStaticMarkup(<Icon name={name} />);
      expect(markup).not.toMatch(/#[0-9a-f]{3,6}"|"white"/i);
    }
  });
});

describe('brand files', () => {
  it('exist for every brand', () => {
    for (const brand of brands) {
      for (const file of brandFiles) {
        expect(existsSync(resolve(__dirname, '../src/assets/brands', brand, file))).toBe(true);
      }
    }
  });
});

describe('SSR', () => {
  it('renders every atom without browser globals', () => {
    const markup = renderToStaticMarkup(
      <>
        <Button icon="mailbox">Send</Button>
        <IconButton icon="moon" label="Theme" />
        <Spinner label="Loading" />
      </>,
    );
    expect(markup).toContain('w-button');
    expect(markup).toContain('w-icon-button');
  });
});

describe('PasswordInput', () => {
  it('reveals and hides what was typed', async () => {
    render(
      <PasswordInput aria-label="Password" revealLabel="Show password" defaultValue="secret" />,
    );
    const input = screen.getByLabelText('Password');
    const toggle = screen.getByRole('button', { name: 'Show password' });
    expect(input).toHaveAttribute('type', 'password');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows an eye to reveal and a crossed eye to hide', () => {
    render(<PasswordInput aria-label="Password" revealLabel="Show password" />);
    const toggle = screen.getByRole('button', { name: 'Show password' });
    expect(toggle.querySelector('.w-password-input__icon--show')).not.toBeNull();
    expect(toggle.querySelector('.w-password-input__icon--hide')).not.toBeNull();
  });
});

describe('Field placeholder', () => {
  it('hands the placeholder to the control', () => {
    render(
      <Field label="Email" placeholder="name@luminaw.co">
        {(control) => <input {...control} />}
      </Field>,
    );
    expect(screen.getByLabelText('Email')).toHaveAttribute('placeholder', 'name@luminaw.co');
  });
});

describe('Card padding', () => {
  it('is spacious only when asked', () => {
    const { rerender } = render(<Card padding="spacious">Body</Card>);
    expect(screen.getByText('Body')).toHaveClass('w-card--spacious');
    rerender(<Card>Body</Card>);
    expect(screen.getByText('Body')).not.toHaveClass('w-card--spacious');
  });
});

describe('Dialog', () => {
  it('centres itself and lets a narrow one grow with its content', () => {
    const css = readFileSync(resolve(__dirname, '../src/styles/components.css'), 'utf8');
    expect(css).toMatch(/\.w-dialog \{[^}]*margin: auto;/);
    expect(css).toMatch(/\.w-dialog--narrow \{[^}]*width: fit-content;/);
  });

  it('takes the narrow panel width only when asked', () => {
    const { rerender } = render(
      <Dialog open title="Sign in" onClose={() => {}} size="narrow">
        <p>Body</p>
      </Dialog>,
    );
    expect(screen.getByRole('dialog', { hidden: true })).toHaveClass('w-dialog--narrow');
    rerender(
      <Dialog open title="Sign in" onClose={() => {}}>
        <p>Body</p>
      </Dialog>,
    );
    expect(screen.getByRole('dialog', { hidden: true })).not.toHaveClass('w-dialog--narrow');
  });

  function renderDialog() {
    const onClose = vi.fn();
    render(
      <Dialog open title="Edit profile" onClose={onClose}>
        <p>Body</p>
      </Dialog>,
    );
    const dialog = screen.getByRole('dialog', { hidden: true });
    dialog.getBoundingClientRect = () =>
      ({ left: 100, right: 300, top: 100, bottom: 300, width: 200, height: 200 }) as DOMRect;
    return { dialog, onClose };
  }

  it('closes on a click on the backdrop', () => {
    const { dialog, onClose } = renderDialog();
    fireEvent.mouseDown(dialog, { clientX: 20, clientY: 20 });
    fireEvent.click(dialog, { clientX: 20, clientY: 20 });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('stays open on clicks inside, and on a press that starts inside and ends outside', () => {
    const { dialog, onClose } = renderDialog();
    fireEvent.mouseDown(dialog, { clientX: 150, clientY: 150 });
    fireEvent.click(dialog, { clientX: 150, clientY: 150 });
    const body = screen.getByText('Body');
    fireEvent.mouseDown(body, { clientX: 150, clientY: 150 });
    fireEvent.click(body, { clientX: 150, clientY: 150 });
    fireEvent.mouseDown(dialog, { clientX: 150, clientY: 150 });
    fireEvent.click(dialog, { clientX: 20, clientY: 20 });
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('ConfirmDialog', () => {
  it('confirms a destructive action with a red trash button and a loading state', () => {
    const onConfirm = vi.fn();
    const { rerender } = render(
      <ConfirmDialog
        open
        tone="danger"
        title="Delete Acme?"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onClose={() => undefined}
        onConfirm={onConfirm}
      >
        This cannot be undone.
      </ConfirmDialog>,
    );
    const confirm = screen.getByRole('button', { name: 'Delete', hidden: true });
    expect(confirm).toHaveClass('w-button--primary', 'w-button--danger');
    expect(confirm.querySelector('svg')?.innerHTML).toBe(
      document
        .createRange()
        .createContextualFragment(renderToStaticMarkup(<Icon name="trash" />))
        .querySelector('svg')?.innerHTML,
    );
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledOnce();
    rerender(
      <ConfirmDialog
        open
        tone="danger"
        title="Delete Acme?"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        loading
        loadingLabel="Deleting"
        onClose={() => undefined}
        onConfirm={onConfirm}
      >
        This cannot be undone.
      </ConfirmDialog>,
    );
    const busy = screen.getByRole('button', { name: 'Deleting', hidden: true });
    expect(busy).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(busy);
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('keeps the default confirmation blue with a check icon', () => {
    render(
      <ConfirmDialog
        open
        title="Publish?"
        confirmLabel="Publish"
        cancelLabel="Cancel"
        onClose={() => undefined}
        onConfirm={() => undefined}
      >
        It becomes public.
      </ConfirmDialog>,
    );
    expect(screen.getByRole('button', { name: 'Publish', hidden: true })).not.toHaveClass(
      'w-button--danger',
    );
  });
});
