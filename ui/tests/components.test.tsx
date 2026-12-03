import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Button,
  Icon,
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

  it('places the icon at the end on request', () => {
    render(
      <Button icon="arrow-right" iconPosition="end" size="compact" variant="ghost">
        Next
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Next' });
    expect(button).toHaveClass('w-button--ghost', 'w-button--compact');
    expect(button.lastElementChild).toHaveClass('w-button__icon');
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
