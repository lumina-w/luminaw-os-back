import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Button, Icon, IconButton, brandFiles, brands, buttonClassName, iconNames } from '../src';

describe('Button', () => {
  it('renders a primary large button by default', () => {
    render(<Button>Send</Button>);
    const button = screen.getByRole('button', { name: 'Send' });
    expect(button).toHaveClass('w-button', 'w-button--primary', 'w-button--lg');
    expect(button).toHaveAttribute('type', 'button');
  });

  it('disables and marks busy while loading', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick} variant="secondary">
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('exposes its class builder for links styled as buttons', () => {
    expect(buttonClassName({ variant: 'tertiary', size: 'md', className: 'x' })).toBe(
      'w-button w-button--tertiary w-button--md x',
    );
    expect(buttonClassName()).toBe('w-button w-button--primary w-button--lg');
  });
});

describe('IconButton', () => {
  it('uses the label as accessible name', () => {
    render(
      <IconButton label="Open menu" size="lg">
        <Icon name="list" />
      </IconButton>,
    );
    expect(screen.getByRole('button', { name: 'Open menu' })).toHaveClass('w-icon-button--lg');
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
        <Button leadingIcon={<Icon name="mailbox" />}>Send</Button>
        <IconButton label="Theme">
          <Icon name="moon" />
        </IconButton>
      </>,
    );
    expect(markup).toContain('w-button');
    expect(markup).toContain('w-icon-button');
  });
});
