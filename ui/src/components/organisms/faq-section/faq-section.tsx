import type { ReactNode } from 'react';
import { Accordion } from '@/components/molecules/disclosure/disclosure';
import { SectionHeader } from '@/components/molecules/section-header/section-header';
import { cn } from '@/lib/cn';

export interface FaqItem {
  id: string;
  question: string;
  answer: ReactNode;
  /** Plain text of the answer, for structured data. */
  answerText?: string;
}

export interface FaqSectionProps {
  title: ReactNode;
  items: readonly FaqItem[];
  eyebrow?: ReactNode;
  intro?: ReactNode;
  index?: number;
  /** "Still have questions?" with a contact action, beside or under the list. */
  aside?: ReactNode;
  className?: string;
}

/** Schema.org FAQPage data for the items that carry `answerText`. */
export function faqJsonLd(items: readonly FaqItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items
      .filter((item) => item.answerText != null)
      .map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answerText },
      })),
  };
}

/** Frequent questions as an accordion, with an optional contact aside. */
export function FaqSection({
  title,
  items,
  eyebrow,
  intro,
  index,
  aside,
  className,
}: FaqSectionProps) {
  return (
    <section
      className={cn('w-faq-section', aside != null ? 'w-faq-section--aside' : undefined, className)}
    >
      <div className="w-faq-section__main">
        <SectionHeader title={title} label={eyebrow} intro={intro} index={index} />
        <Accordion
          indicator="plus"
          headingLevel={3}
          items={items.map((item) => ({
            id: item.id,
            summary: item.question,
            content: item.answer,
          }))}
        />
      </div>
      {aside != null ? <aside className="w-faq-section__aside">{aside}</aside> : undefined}
    </section>
  );
}
