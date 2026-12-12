import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  Breadcrumbs,
  IconButton,
  PageLoader,
  Skeleton,
  Slider,
  Switch,
  Tabs,
  Tooltip,
  internalNavigation,
  pageLoaderTiming,
} from '@/.';

describe('Switch', () => {
  it('is a switch named by its setting', async () => {
    const onChange = vi.fn();
    render(<Switch onChange={onChange}>Email notifications</Switch>);
    const control = screen.getByRole('switch', { name: 'Email notifications' });
    expect(control).not.toBeChecked();
    await userEvent.click(control);
    expect(control).toBeChecked();
    expect(onChange).toHaveBeenCalledOnce();
  });
});

describe('Slider', () => {
  it('tracks its own value, fill and formatted text', () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    render(
      <Slider
        aria-label="Budget"
        defaultValue={20}
        formatValue={(value) => `${value} pages`}
        onChange={onChange}
        onValueChange={onValueChange}
        showValue
      />,
    );
    const slider = screen.getByRole('slider', { name: 'Budget' });
    expect(slider).toHaveAttribute('aria-valuetext', '20 pages');
    expect(slider.style.getPropertyValue('--_fill')).toBe('20%');
    fireEvent.change(slider, { target: { value: '50' } });
    expect(onValueChange).toHaveBeenCalledWith(50);
    expect(onChange).toHaveBeenCalledOnce();
    expect(screen.getByText('50 pages')).toBeInTheDocument();
  });

  it('shows the raw value, starts at min and survives an empty range', () => {
    const { container } = render(
      <>
        <Slider aria-label="Plain" max={10} min={2} showValue />
        <Slider aria-label="Flat" max={5} min={5} value={5} />
      </>,
    );
    expect(screen.getByRole('slider', { name: 'Plain' })).toHaveValue('2');
    expect(container.querySelector('.w-slider__value')).toHaveTextContent('2');
    expect(screen.getByRole('slider', { name: 'Flat' }).style.getPropertyValue('--_fill')).toBe(
      '0%',
    );
  });
});

describe('Skeleton', () => {
  it('renders text lines, blocks and circles hidden from assistive tech', () => {
    const { container } = render(
      <>
        <Skeleton lines={3} width="50%" />
        <Skeleton height="64px" shape="block" />
        <Skeleton shape="circle" width="40px" />
      </>,
    );
    expect(container.querySelectorAll('.w-skeleton--text')).toHaveLength(3);
    expect(container.querySelector('.w-skeleton--block')).toHaveStyle({ height: '64px' });
    expect(container.querySelector('.w-skeleton--circle')).toHaveStyle({
      width: '40px',
      height: '40px',
    });
    container
      .querySelectorAll(':scope > span')
      .forEach((node) => expect(node).toHaveAttribute('aria-hidden', 'true'));
  });
});

describe('Tooltip', () => {
  it('describes its trigger and closes with Escape until the pointer leaves', async () => {
    render(
      <Tooltip content="Takes two minutes">
        <button type="button">Quote</button>
      </Tooltip>,
    );
    const button = screen.getByRole('button', { name: 'Quote' });
    expect(button).toHaveAccessibleDescription('Takes two minutes');
    const wrapper = button.parentElement!;
    button.focus();
    await userEvent.keyboard('{Escape}');
    expect(wrapper).toHaveAttribute('data-dismissed');
    fireEvent.mouseLeave(wrapper);
    expect(wrapper).not.toHaveAttribute('data-dismissed');
    await userEvent.keyboard('{Escape}');
    await userEvent.keyboard('a');
    expect(wrapper).toHaveAttribute('data-dismissed');
    fireEvent.focusOut(button);
    expect(wrapper).not.toHaveAttribute('data-dismissed');
  });

  it('hides a label tooltip from screen readers', () => {
    const { container } = render(
      <Tooltip content="Share" kind="label" placement="bottom">
        <IconButton icon="share-network" label="Share" />
      </Tooltip>,
    );
    expect(screen.getByRole('button', { name: 'Share' })).not.toHaveAttribute('aria-describedby');
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(container.querySelector('.w-tooltip__bubble--bottom')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });
});

describe('Tooltip edge fit', () => {
  const place = (left: number, width: number) => {
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left,
      width,
      top: 100,
      right: left + width,
      bottom: 140,
      height: 40,
    } as DOMRect);
    const offset = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(160);
    const client = vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(390);
    return () => {
      rect.mockRestore();
      offset.mockRestore();
      client.mockRestore();
    };
  };
  const shift = () =>
    document
      .querySelector<HTMLElement>('.w-tooltip__bubble')!
      .style.getPropertyValue('--_tooltip-shift');

  it('slides a bubble near the right edge back into the viewport', () => {
    const restore = place(350, 40);
    render(
      <Tooltip content="Write something first">
        <button type="button">Send</button>
      </Tooltip>,
    );
    // Centre 370, bubble 290..450: 68 px past the 382 px limit.
    expect(shift()).toBe('-68px');
    restore();
  });

  it('slides a bubble near the left edge right and leaves a centred one alone', () => {
    const restore = place(0, 40);
    render(
      <Tooltip content="You are on the first page">
        <button type="button">Previous</button>
      </Tooltip>,
    );
    expect(shift()).toBe('68px');
    restore();
    const again = place(150, 40);
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Previous' }).parentElement!);
    expect(shift()).toBe('0px');
    again();
  });
});

describe('Breadcrumbs', () => {
  it('links every step and marks the last one as the current page', () => {
    render(
      <Breadcrumbs
        items={[{ label: 'Home', href: '/' }, { label: 'Section' }, { label: 'Post', href: '/p' }]}
        label="Breadcrumb"
      />,
    );
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Home' })).toHaveClass('w-text-link--list');
    expect(screen.queryByRole('link', { name: 'Section' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Post' })).toBeNull();
    expect(screen.getByText('Post')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Section')).not.toHaveAttribute('aria-current');
  });
});

describe('Tabs', () => {
  const items = [
    {
      value: 'off',
      label: 'Off',
      icon: 'user' as const,
      content: 'Nothing',
      disabled: true,
      disabledReason: 'Owners only',
    },
    { value: 'a', label: 'Profile', icon: 'user' as const, content: 'Profile panel' },
    { value: 'b', label: 'Security', icon: 'shield-check' as const, content: 'Security panel' },
    { value: 'c', label: 'Billing', icon: 'user' as const, content: 'Billing panel' },
  ];

  it('selects the first enabled tab and moves with the keyboard', async () => {
    const onValueChange = vi.fn();
    render(<Tabs items={items} label="Account" onValueChange={onValueChange} />);
    expect(screen.getByRole('tablist', { name: 'Account' })).toBeInTheDocument();
    const profile = screen.getByRole('tab', { name: 'Profile' });
    expect(profile).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Profile' })).toHaveTextContent('Profile panel');

    profile.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Security' })).toHaveFocus();
    expect(onValueChange).toHaveBeenLastCalledWith('b');
    await userEvent.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Billing' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowRight}');
    expect(profile).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Billing' })).toHaveFocus();
    await userEvent.keyboard('{Home}');
    expect(profile).toHaveFocus();
    await userEvent.keyboard('x');
    expect(profile).toHaveFocus();
    await userEvent.click(screen.getByRole('tab', { name: 'Security' }));
    expect(screen.getByRole('tabpanel', { name: 'Security' })).toBeVisible();
  });

  it('follows a controlled value', () => {
    render(<Tabs items={items} label="Account" value="c" />);
    expect(screen.getByRole('tab', { name: 'Billing' })).toHaveAttribute('tabindex', '0');
  });

  it('starts on a default value', () => {
    render(<Tabs defaultValue="b" items={items} label="Account" />);
    expect(screen.getByRole('tab', { name: 'Security' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps an enabled tab reachable when the requested value is disabled', () => {
    render(<Tabs defaultValue="off" items={items} label="Account" />);
    expect(screen.getByRole('tab', { name: 'Profile' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tabpanel', { name: 'Profile' })).toBeVisible();
  });
});

describe('Tabs height', () => {
  it('eases the panel area to the height of the selected panel', () => {
    const observers: (() => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          observers.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    );
    const heights: Record<string, number> = { Short: 40, Tall: 300 };
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return heights[this.textContent ?? ''] ?? 0;
    });
    render(
      <Tabs
        label="Sizes"
        items={[
          { value: 'short', label: 'One', icon: 'user', content: 'Short' },
          { value: 'tall', label: 'Two', icon: 'user', content: 'Tall' },
        ]}
      />,
    );
    const area = document.querySelector('.w-tabs__panels') as HTMLElement;
    act(() => observers.at(-1)!());
    expect(area.style.height).toBe('40px');
    expect(area).not.toHaveAttribute('data-resizing');
    fireEvent.click(screen.getByRole('tab', { name: 'Two' }));
    act(() => observers.at(-1)!());
    expect(area.style.height).toBe('300px');
    expect(area).toHaveAttribute('data-resizing');
    fireEvent.transitionEnd(area);
    expect(area).not.toHaveAttribute('data-resizing');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});

describe('PageLoader', () => {
  it('covers the page while active and announces it', () => {
    const { container, rerender } = render(<PageLoader active mark="/mark.png" />);
    const loader = container.querySelector('.w-page-loader')!;
    expect(loader).toHaveAttribute('data-active');
    expect(loader).not.toHaveAttribute('data-surface');
    expect(container.querySelector('.w-page-loader__bar')).not.toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Loading page');
    rerender(<PageLoader active={false} mark="/mark.png" />);
    expect(loader).not.toHaveAttribute('data-active');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('uses the theme canvas and supports hiding the bar', () => {
    const { container } = render(
      <PageLoader active label="Please wait" mark="/mark.png" progress={false} tone="canvas" />,
    );
    expect(container.querySelector('.w-page-loader')).not.toHaveAttribute('data-surface');
    expect(container.querySelector('.w-page-loader__bar')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Please wait');
  });
});

describe('internalNavigation', () => {
  const location = { href: 'https://example.com/blog?page=1' };
  function click(html: string, init: Partial<MouseEvent> = {}) {
    document.body.innerHTML = html;
    const target = document.body.querySelector('[data-target]') ?? document.body.firstChild;
    return internalNavigation(
      {
        defaultPrevented: false,
        button: 0,
        metaKey: false,
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        target,
        ...init,
      },
      location,
    );
  }

  it('returns the destination of a click to another page of the site', () => {
    expect(click('<a href="/services"><span data-target>Go</span></a>')?.pathname).toBe(
      '/services',
    );
    expect(click('<a href="/blog?page=2">Next</a>')?.search).toBe('?page=2');
    expect(click('<a href="/about" target="_self">Go</a>')).not.toBeNull();
  });

  it('ignores clicks that do not leave the page or the site', () => {
    expect(click('<a href="#top">Top</a>')).toBeNull();
    expect(click('<a href="/blog?page=1#c">Same</a>')).toBeNull();
    expect(click('<a href="https://github.com">Out</a>')).toBeNull();
    expect(click('<a href="/x" target="_blank">New tab</a>')).toBeNull();
    expect(click('<a href="/file.pdf" download>File</a>')).toBeNull();
    expect(click('<button>Not a link</button>')).toBeNull();
    expect(click('<a href="/x">Go</a>', { metaKey: true })).toBeNull();
    expect(click('<a href="/x">Go</a>', { ctrlKey: true })).toBeNull();
    expect(click('<a href="/x">Go</a>', { shiftKey: true })).toBeNull();
    expect(click('<a href="/x">Go</a>', { altKey: true })).toBeNull();
    expect(click('<a href="/x">Go</a>', { button: 1 })).toBeNull();
    expect(click('<a href="/x">Go</a>', { defaultPrevented: true })).toBeNull();
    expect(click('<a href="/x">Go</a>', { target: null })).toBeNull();
  });

  it('reads window.location by default and exposes the shared timings', () => {
    document.body.innerHTML = '<a href="/elsewhere">Go</a>';
    const event = new MouseEvent('click', { button: 0 });
    Object.defineProperty(event, 'target', { value: document.body.firstChild });
    expect(internalNavigation(event)?.pathname).toBe('/elsewhere');
    expect(pageLoaderTiming).toEqual({ showDelay: 150, minimum: 400, maxVisible: 6000 });
  });
});
