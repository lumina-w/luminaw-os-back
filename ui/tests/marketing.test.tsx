import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  Agenda,
  CaseStudy,
  FaqSection,
  FeatureGrid,
  Hero,
  Pricing,
  ProcessGuide,
  ProcessSteps,
  ProductFeature,
  ProjectGrid,
  Statement,
  faqJsonLd,
} from '@/.';

describe('Hero and Statement', () => {
  it('splits with media and centres without it', () => {
    const { container, rerender } = render(
      <Hero
        title="Promise"
        eyebrow="Eyebrow"
        actions={<a href="#a">Go</a>}
        media={<img alt="m" />}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Promise' })).toBeInTheDocument();
    expect(container.querySelector('.w-hero--split')).not.toBeNull();
    rerender(<Hero title="Promise" align="center" proof="Proof" />);
    expect(container.querySelector('.w-hero--center')).not.toBeNull();
  });

  it('sets the inverse statement on a dark surface', () => {
    const { container } = render(
      <Statement title="Belief" tone="inverse" footer="Sign">
        <p>Body</p>
      </Statement>,
    );
    expect(container.querySelector('[data-surface="dark"]')).not.toBeNull();
  });
});

describe('FeatureGrid, Pricing and ProductFeature', () => {
  it('lists features with points under a section heading', () => {
    render(
      <FeatureGrid
        title="Services"
        index={1}
        tone="danger"
        columns={2}
        items={[
          {
            id: 'a',
            title: 'API',
            href: '/api',
            icon: 'cpu',
            points: ['Tests'],
            meta: 'From 4 weeks',
            action: <a href="#b">Book</a>,
          },
        ]}
      />,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'API' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'API' })).toHaveAttribute('href', '/api');
    expect(screen.getByText('Tests')).toBeInTheDocument();
  });

  it('marks the recommended plan', () => {
    const { container } = render(
      <Pricing
        title="Plans"
        controls="Monthly"
        footnote="VAT included"
        plans={[
          { id: 'a', name: 'Start', price: '$1', features: ['One'], action: <a href="#a">Pick</a> },
          {
            id: 'b',
            name: 'Team',
            price: '$2',
            priceNote: 'yearly',
            features: ['Two'],
            action: <a href="#b">Pick</a>,
            highlighted: true,
            badge: 'Best',
          },
        ]}
      />,
    );
    expect(container.querySelectorAll('.w-pricing__plan--highlighted')).toHaveLength(1);
    expect(screen.getByText('Best')).toBeInTheDocument();
  });

  it('places the media of a reversed feature first', () => {
    const { container } = render(
      <ProductFeature
        title="CRM"
        points={['Reminders']}
        media={<img alt="crm" />}
        reverse
        actions="Go"
      />,
    );
    expect(container.querySelector('.w-product-feature--reverse')).not.toBeNull();
  });
});

describe('CaseStudy, ProjectGrid and FaqSection', () => {
  it('numbers sections and indexes them', () => {
    render(
      <CaseStudy
        title="Case"
        brief={[{ id: 'r', label: 'Role', content: 'Backend' }]}
        results={[{ id: '1', value: '3x', label: 'Faster' }]}
        resultsTitle="Results"
        indexLabel="In this case"
        sections={[
          { id: 'c', title: 'Challenge', content: 'x' },
          { id: 'a', title: 'Approach', content: 'y' },
        ]}
      />,
    );
    expect(screen.getByRole('navigation', { name: 'In this case' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Approach' })).toHaveAttribute('href', '#a');
    expect(screen.getByRole('region', { name: 'Challenge' })).toBeInTheDocument();
    expect(screen.getByText('3x')).toBeInTheDocument();
  });

  it('links each project', () => {
    render(
      <ProjectGrid
        featuredFirst
        items={[{ id: '1', title: 'TerraCore', href: '/t', tags: ['Django'], meta: '2026' }]}
      />,
    );
    expect(screen.getByRole('link', { name: 'TerraCore' })).toHaveAttribute('href', '/t');
    expect(screen.getByText('Django')).toBeInTheDocument();
  });

  it('answers questions and emits structured data', () => {
    const items = [
      { id: '1', question: 'How long?', answer: 'Weeks', answerText: 'Weeks' },
      { id: '2', question: 'NDA?', answer: 'Yes' },
    ];
    render(<FaqSection title="FAQ" items={items} aside="Contact" />);
    fireEvent.click(screen.getByRole('button', { name: 'How long?' }));
    expect(screen.getByText('Weeks')).toBeVisible();
    const data = faqJsonLd(items) as { mainEntity: unknown[] };
    expect(data.mainEntity).toHaveLength(1);
  });
});

describe('ProcessSteps, Agenda and ProcessGuide', () => {
  it('numbers the steps', () => {
    render(
      <ProcessSteps title="Process" steps={[{ id: '1', title: 'Plan', duration: 'Week 1' }]} />,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Plan' })).toBeInTheDocument();
  });

  it('groups items by day and shows empty days', () => {
    render(
      <Agenda
        label="Follow-ups"
        days={[
          {
            id: 't',
            label: 'Today',
            dateTime: '2026-12-09',
            items: [
              {
                id: '1',
                title: 'Call Ana',
                time: '9:00',
                tone: 'danger',
                meta: 'WhatsApp',
                description: 'Proposal',
                actions: 'Done',
              },
            ],
          },
          { id: 'm', label: 'Tomorrow', items: [], empty: 'Nothing due' },
        ]}
      />,
    );
    expect(screen.getByRole('region', { name: 'Follow-ups' })).toBeInTheDocument();
    expect(screen.getByText('Call Ana')).toBeInTheDocument();
    expect(screen.getByText('Nothing due')).toBeInTheDocument();
  });

  it('toggles steps and reports progress', () => {
    const onToggle = vi.fn();
    render(
      <ProcessGuide
        title="Onboarding"
        progressLabel={(done, total) => `${done} of ${total}`}
        onToggle={onToggle}
        steps={[
          { id: 'a', name: 'Send proposal', title: 'Send proposal', done: true },
          { id: 'b', name: 'Sign', title: 'Sign', content: 'Use the template', meta: '1 day' },
        ]}
      />,
    );
    expect(screen.getByRole('progressbar', { name: '1 of 2' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sign' }));
    expect(onToggle).toHaveBeenCalledWith('b', true);
  });

  it('keeps steps read-only without a handler', () => {
    render(
      <ProcessGuide
        title="Guide"
        progressLabel={() => 'none'}
        readOnlyReason="Only the owner edits"
        steps={[{ id: 'a', name: 'Step', title: 'Step' }]}
      />,
    );
    expect(screen.getByRole('checkbox', { name: 'Step' })).toBeDisabled();
  });
});
