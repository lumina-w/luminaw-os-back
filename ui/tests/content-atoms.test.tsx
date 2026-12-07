import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  ChoiceChip,
  Code,
  CodeBlock,
  Figure,
  LanguageToggle,
  List,
  Logo,
  brandNames,
  Marker,
  Meta,
  NavLink,
  Notice,
  Numeral,
  Price,
  Quote,
  Stat,
  Stepper,
  Tag,
  TextLink,
  ThemeToggle,
  formatPrice,
} from '@/.';

describe('LanguageToggle', () => {
  it('renders a link whose name contains the visible code', () => {
    render(<LanguageToggle code="EN" href="/en/" lang="en" language="English" />);
    const link = screen.getByRole('link', { name: 'English, EN' });
    expect(link).toHaveAttribute('hreflang', 'en');
    expect(link).toHaveClass('w-language-toggle');
  });

  it('renders a button without href', async () => {
    const onClick = vi.fn();
    render(<LanguageToggle code="ES" lang="es" language="Español" onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Español, ES' });
    expect(button).toHaveAttribute('type', 'button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('ThemeToggle', () => {
  it('reports the dark theme as pressed and asks for the other theme', async () => {
    const onThemeChange = vi.fn();
    const { rerender } = render(
      <ThemeToggle label="Dark theme" onThemeChange={onThemeChange} theme="light" />,
    );
    const button = screen.getByRole('button', { name: 'Dark theme' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(button);
    expect(onThemeChange).toHaveBeenCalledWith('dark');
    rerender(<ThemeToggle label="Night mode" onThemeChange={onThemeChange} theme="dark" />);
    expect(screen.getByRole('button', { name: 'Night mode' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onThemeChange).toHaveBeenLastCalledWith('light');
  });
});

describe('NavLink', () => {
  it('marks the current page with the bar variant by default', () => {
    render(
      <NavLink current href="/blog">
        Blog
      </NavLink>,
    );
    const link = screen.getByRole('link', { name: 'Blog' });
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(link).toHaveClass('w-nav-link--bar');
  });

  it('opens external links in a new tab with the icon first', () => {
    render(
      <NavLink external href="https://example.com" variant="pill">
        Docs
      </NavLink>,
    );
    const link = screen.getByRole('link', { name: 'Docs' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link.firstElementChild?.tagName.toLowerCase()).toBe('svg');
    expect(link).not.toHaveAttribute('aria-current');
  });

  it('keeps an explicit target', () => {
    render(
      <NavLink external href="https://example.com" target="docs">
        Docs
      </NavLink>,
    );
    expect(screen.getByRole('link')).toHaveAttribute('target', 'docs');
  });
});

describe('TextLink external', () => {
  it('adds the icon and a new tab', () => {
    render(
      <TextLink external href="https://example.com">
        Source
      </TextLink>,
    );
    const link = screen.getByRole('link', { name: 'Source' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.querySelector('.w-text-link__icon')).not.toBeNull();
  });
});

describe('Tag', () => {
  it('links and marks the current tag', () => {
    render(
      <>
        <Tag current href="/tags/ai">
          AI
        </Tag>
        <Tag href="/tags/web" variant="ghost">
          Web
        </Tag>
      </>,
    );
    expect(screen.getByRole('link', { name: 'AI' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Web' })).toHaveClass('w-tag--ghost');
  });
});

describe('Price', () => {
  it('formats COP without decimals and USD with its symbol', () => {
    expect(formatPrice(1500000, 'COP')).toMatch(/1\.500\.000/);
    expect(formatPrice(49.5, 'USD')).toBe('$49.5');
    expect(formatPrice(1200, 'USD', 'es-CO')).toMatch(/1\.200/);
  });

  it('shows the currency code and period', () => {
    const { container } = render(<Price amount={49} currency="USD" period="/ month" />);
    expect(container.textContent).toBe('$49 USD / month');
    render(<Price amount={10} currency="COP" />);
    expect(screen.getByText('COP')).toHaveClass('w-price__currency');
  });
});

describe('Marker and List', () => {
  it('hides the marker and applies shape, size and tone', () => {
    const { container } = render(<Marker shape="dot" size="md" tone="success" />);
    const marker = container.firstElementChild!;
    expect(marker).toHaveAttribute('aria-hidden', 'true');
    expect(marker).toHaveClass('w-marker--dot', 'w-marker--md', 'w-marker--success');
  });

  it('renders a list with its marker', () => {
    render(
      <List marker="check">
        <li>One</li>
      </List>,
    );
    expect(screen.getByRole('list')).toHaveClass('w-list--check');
    expect(screen.getByRole('listitem')).toHaveTextContent('One');
  });
});

describe('Meta', () => {
  it('separates items with hidden markers', () => {
    const { container } = render(
      <Meta
        items={[
          { id: 'date', children: 'May 4' },
          { id: 'time', children: '6 min', icon: 'clock' },
        ]}
      />,
    );
    expect(container.textContent).toBe('May 4  6 min');
    expect(container.querySelectorAll('.w-marker')).toHaveLength(1);
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });
});

describe('Code', () => {
  it('preserves native code semantics and forwards contextual attributes', () => {
    render(
      <Code lang="en" aria-describedby="code-description">
        npm install
      </Code>,
    );
    const code = screen.getByText('npm install');
    expect(code.tagName).toBe('CODE');
    expect(code).toHaveAttribute('lang', 'en');
    expect(code).toHaveAttribute('aria-describedby', 'code-description');
    expect(code).not.toHaveAttribute('role');
  });

  it('renders inline code and captioned code blocks', () => {
    render(
      <>
        <Code>pnpm build</Code>
        <CodeBlock label="bash">pnpm test</CodeBlock>
        <CodeBlock>ls</CodeBlock>
      </>,
    );
    expect(screen.getByText('pnpm build')).toHaveClass('w-code');
    expect(screen.getByText('bash').closest('figure')).toHaveTextContent('pnpm test');
    expect(screen.getByText('ls').closest('pre')).toBeInTheDocument();
  });
});

describe('Quote', () => {
  it('renders the quotation, source and attribution', () => {
    const { container } = render(
      <Quote attribution="Ana" source="https://example.com" variant="pull">
        Less, but better.
      </Quote>,
    );
    expect(container.querySelector('blockquote')).toHaveAttribute('cite', 'https://example.com');
    expect(screen.getByText('Ana').tagName.toLowerCase()).toBe('figcaption');
    expect(container.firstElementChild).toHaveClass('w-quote--pull');
  });

  it('omits the attribution', () => {
    const { container } = render(<Quote>Quote</Quote>);
    expect(container.querySelector('figcaption')).toBeNull();
  });
});

describe('Figure', () => {
  it('renders image, ratio, bar and caption', () => {
    const { container } = render(
      <Figure accentBar alt="Portrait" caption="Fig. 01" ratio="4/5" src="/a.png" />,
    );
    const image = screen.getByRole('img', { name: 'Portrait' });
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(container.querySelector('.w-figure__frame')).toHaveClass(
      'w-figure__frame--4-5',
      'w-figure__frame--bar',
    );
    expect(screen.getByText('Fig. 01').tagName.toLowerCase()).toBe('figcaption');
  });

  it('renders without caption', () => {
    const { container } = render(<Figure alt="" src="/a.png" />);
    expect(container.querySelector('figcaption')).toBeNull();
  });
});

describe('Notice', () => {
  it('announces only danger notices', () => {
    render(
      <>
        <Notice title="Draft saved" tone="success">
          Saved
        </Notice>
        <Notice tone="danger">Payment failed</Notice>
      </>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Payment failed');
    expect(screen.getByText('Draft saved')).toHaveClass('w-notice__title');
  });
});

describe('Stat', () => {
  it('colors the trend by meaning', () => {
    const { container } = render(
      <>
        <Stat label="Clients" note="2025" trend={{ direction: 'up', children: '12%' }} value="40" />
        <Stat
          label="Churn"
          size="lg"
          trend={{ direction: 'down', children: '3%', positive: true }}
          value="2%"
        />
        <Stat label="Cost" size="sm" trend={{ direction: 'down', children: '5%' }} value="9" />
        <Stat label="Plain" value="1" />
      </>,
    );
    const trends = container.querySelectorAll('.w-stat__trend');
    expect(trends[0]).toHaveClass('w-tone--success');
    expect(trends[1]).toHaveClass('w-tone--success');
    expect(trends[2]).toHaveClass('w-tone--danger');
    expect(screen.getByText('2025')).toHaveClass('w-tone--secondary');
  });
});

describe('Stepper', () => {
  it('marks the current step and fills the bar to it', () => {
    render(
      <Stepper
        current={2}
        progressLabel="Step 2 of 3"
        steps={[{ label: 'Company' }, { label: 'Team' }, { label: 'Billing' }]}
      />,
    );
    const steps = screen.getAllByRole('listitem');
    expect(steps).toHaveLength(3);
    expect(steps[0]).toHaveClass('w-stepper__step--done');
    expect(steps[1]).toHaveAttribute('aria-current', 'step');
    expect(steps[2]).toHaveClass('w-stepper__step--ahead');
    expect(screen.getByText('Billing')).toHaveClass('w-tone--secondary');
    const bar = screen.getByRole('progressbar', { name: 'Step 2 of 3' });
    expect(bar).toHaveAttribute('aria-valuenow', String(Math.round((2 / 3) * 100)));
  });

  it('keeps an out-of-range step inside the flow', () => {
    render(
      <Stepper current={9} progressLabel="Done" steps={[{ label: 'One' }, { label: 'Two' }]} />,
    );
    expect(screen.getByText('Two').closest('li')).toHaveAttribute('aria-current', 'step');
  });
});

describe('Numeral', () => {
  it('pads and hides the number', () => {
    const { container } = render(<Numeral value={3} />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(container.firstElementChild).toHaveAttribute('data-value', '03');
  });
});

describe('ChoiceChip', () => {
  it('works as a radio by default and as a checkbox', async () => {
    render(
      <>
        <ChoiceChip name="budget" value="s">
          Small
        </ChoiceChip>
        <ChoiceChip type="checkbox">Web</ChoiceChip>
      </>,
    );
    const radio = screen.getByRole('radio', { name: 'Small' });
    await userEvent.click(screen.getByText('Small'));
    expect(radio).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Web' })).not.toBeChecked();
  });
});

describe('Logo', () => {
  it('renders the brand wordmark with a decorative mark', () => {
    const { container } = render(<Logo brand="lumina-w" product="Docs" src="/m.png" />);
    expect(container.textContent).toBe(`${brandNames['lumina-w']} Docs`);
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
  });

  it('links home', () => {
    render(<Logo brand="wavival" href="/" size="sm" src="/m.png" />);
    expect(screen.getByRole('link', { name: brandNames.wavival })).toHaveClass('w-logo--sm');
  });
});
