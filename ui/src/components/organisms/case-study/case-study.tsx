import type { ReactNode } from 'react';
import { Eyebrow } from '@/components/atoms/eyebrow/eyebrow';
import { Heading, Text } from '@/components/atoms/text/text';
import {
  ProjectBrief,
  type ProjectBriefItem,
} from '@/components/molecules/project-brief/project-brief';
import { SectionHeader } from '@/components/molecules/section-header/section-header';
import { Stat } from '@/components/molecules/stat/stat';
import { TableOfContents } from '@/components/organisms/table-of-contents/table-of-contents';
import { cn } from '@/lib/cn';

export interface CaseStudySection {
  /** Anchor id, also used by the index. */
  id: string;
  title: string;
  /** Short label above the title ("Challenge"). */
  label?: ReactNode;
  content: ReactNode;
}

export interface CaseStudyResult {
  id: string;
  value: ReactNode;
  label: ReactNode;
  note?: ReactNode;
}

export interface CaseStudyProps {
  title: ReactNode;
  /** Client or product, above the title. */
  eyebrow?: ReactNode;
  summary?: ReactNode;
  cover?: ReactNode;
  /** Role, timeline, stack, team. */
  brief?: readonly ProjectBriefItem[];
  results?: readonly CaseStudyResult[];
  /** Names the results ("Results"). */
  resultsTitle?: ReactNode;
  /** Numbered sections: challenge, approach, technical detail, outcome. */
  sections: readonly CaseStudySection[];
  /** Names the index of sections ("In this case"); without it there is no index. */
  indexLabel?: string;
  /** Next case, contact band. */
  after?: ReactNode;
  className?: string;
}

/** A project told in numbered sections, with its brief, results and an index that follows the scroll. */
export function CaseStudy({
  title,
  eyebrow,
  summary,
  cover,
  brief,
  results,
  resultsTitle,
  sections,
  indexLabel,
  after,
  className,
}: CaseStudyProps) {
  return (
    <article className={cn('w-case-study', className)}>
      <header className="w-case-study__header">
        {eyebrow != null ? <Eyebrow>{eyebrow}</Eyebrow> : undefined}
        <Heading level={1} variant="display-lg">
          {title}
        </Heading>
        {summary != null ? (
          <Text as="div" variant="lead" tone="secondary">
            {summary}
          </Text>
        ) : undefined}
      </header>
      {cover != null ? <div className="w-case-study__cover">{cover}</div> : undefined}
      {brief != null && brief.length > 0 ? <ProjectBrief items={brief} /> : undefined}
      {results != null && results.length > 0 ? (
        <section className="w-case-study__results">
          {resultsTitle != null ? (
            <Heading level={2} variant="heading-md">
              {resultsTitle}
            </Heading>
          ) : undefined}
          <ul className="w-case-study__stats">
            {results.map((result) => (
              <li key={result.id}>
                <Stat value={result.value} label={result.label} note={result.note} />
              </li>
            ))}
          </ul>
        </section>
      ) : undefined}
      <div
        className={cn(
          'w-case-study__body',
          indexLabel != null ? 'w-case-study__body--indexed' : undefined,
        )}
      >
        {indexLabel != null ? (
          <div className="w-case-study__index">
            <TableOfContents
              label={indexLabel}
              items={sections.map((section) => ({ id: section.id, label: section.title }))}
            />
          </div>
        ) : undefined}
        <div className="w-case-study__sections">
          {sections.map((section, position) => (
            <section
              key={section.id}
              className="w-case-study__section"
              aria-labelledby={section.id}
            >
              <SectionHeader
                title={<span id={section.id}>{section.title}</span>}
                label={section.label}
                index={position + 1}
              />
              <div className="w-case-study__content">{section.content}</div>
            </section>
          ))}
        </div>
      </div>
      {after}
    </article>
  );
}
