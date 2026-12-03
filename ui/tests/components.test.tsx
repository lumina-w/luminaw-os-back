import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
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
} from '../src';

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
    expect(button).toBeDisabled();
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
    expect(screen.getByRole('button', { name: 'Load more' })).toHaveAttribute('aria-busy', 'true');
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
      <Button disabled href="/x" variant="tertiary">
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
    expect(screen.getByRole('button', { name: 'Theme' })).toBeDisabled();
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
    render(<StatusBadge tone="success">Live</StatusBadge>);
    const badge = screen.getByText('Live');
    expect(badge).toHaveClass('w-status-badge--success');
    expect(badge.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    render(<StatusBadge>Draft</StatusBadge>);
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
    expect(bare.container.querySelector('.w-status-dot')).toHaveClass('w-status-dot--neutral');
  });
});

describe('Divider', () => {
  it('renders a rule', () => {
    render(<Divider variant="strong" />);
    expect(screen.getByRole('separator')).toHaveClass('w-divider--strong');
  });

  it('renders a labelled separator', () => {
    render(<Divider>Or</Divider>);
    expect(screen.getByRole('separator')).toHaveTextContent('Or');
  });
});

describe('FloatingButton', () => {
  it('opens its channel in a new tab with a safe rel', () => {
    render(<FloatingButton href="https://wa.me/1" icon="logo-whatsapp" label="WhatsApp" />);
    const link = screen.getByRole('link', { name: 'WhatsApp' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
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
