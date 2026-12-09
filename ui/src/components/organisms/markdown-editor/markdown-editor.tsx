'use client';

import { useRef, useState, type ReactNode } from 'react';
import { IconButton } from '@/components/atoms/button/button';
import { Textarea } from '@/components/atoms/form/form';
import { Tabs } from '@/components/molecules/tabs/tabs';
import type { IconName } from '@/icons/icon-data';
import { cn } from '@/lib/cn';

export type MarkdownAction =
  'bold' | 'italic' | 'heading' | 'subheading' | 'link' | 'bullets' | 'numbers' | 'quote' | 'code';

export interface MarkdownEdit {
  text: string;
  /** Selection after the edit. */
  start: number;
  end: number;
}

const wraps: Partial<Record<MarkdownAction, [string, string]>> = {
  bold: ['**', '**'],
  italic: ['_', '_'],
  link: ['[', '](https://)'],
  code: ['`', '`'],
};
const prefixes: Partial<Record<MarkdownAction, string>> = {
  heading: '## ',
  subheading: '### ',
  bullets: '- ',
  numbers: '1. ',
  quote: '> ',
};

/** Applies a toolbar action to the selection of a markdown text. */
export function applyMarkdown(
  text: string,
  start: number,
  end: number,
  action: MarkdownAction,
): MarkdownEdit {
  const selected = text.slice(start, end);
  if (action === 'code' && selected.includes('\n')) {
    const block = `\`\`\`\n${selected}\n\`\`\``;
    return {
      text: text.slice(0, start) + block + text.slice(end),
      start: start + 4,
      end: start + 4 + selected.length,
    };
  }
  const wrap = wraps[action];
  if (wrap) {
    const [open, close] = wrap;
    return {
      text: text.slice(0, start) + open + selected + close + text.slice(end),
      start: start + open.length,
      end: end + open.length,
    };
  }
  const prefix = prefixes[action] ?? '';
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const lines = text.slice(lineStart, end).split('\n');
  const changed = lines
    .map((line, index) => (action === 'numbers' ? `${index + 1}. ${line}` : `${prefix}${line}`))
    .join('\n');
  return {
    text: text.slice(0, lineStart) + changed + text.slice(end),
    start: start + (action === 'numbers' ? 3 : prefix.length),
    end: lineStart + changed.length,
  };
}

const toolbar: { action: MarkdownAction; icon: IconName }[] = [
  { action: 'heading', icon: 'text-h-two' },
  { action: 'subheading', icon: 'text-h-three' },
  { action: 'bold', icon: 'text-b' },
  { action: 'italic', icon: 'text-italic' },
  { action: 'link', icon: 'link' },
  { action: 'bullets', icon: 'list-bullets' },
  { action: 'numbers', icon: 'list-numbers' },
  { action: 'quote', icon: 'quotes' },
  { action: 'code', icon: 'code' },
];

export interface MarkdownEditorLabels {
  /** Names the field ("Article body"). */
  field: string;
  /** Names the toolbar ("Formatting"). */
  toolbar: string;
  /** Names the tabs ("Editor"). */
  tabs: string;
  write: string;
  preview: string;
  /** One name per toolbar action ("Bold"). */
  actions: Record<MarkdownAction, string>;
}

export interface MarkdownEditorProps {
  value: string;
  onValueChange: (value: string) => void;
  labels: MarkdownEditorLabels;
  /** Renders the markdown for the preview tab, with the product's markdown library. */
  renderPreview: (value: string) => ReactNode;
  /** Shown in the preview tab while the text is empty. */
  previewEmpty?: ReactNode;
  placeholder?: string;
  id?: string;
  invalid?: boolean;
  'aria-describedby'?: string;
  rows?: number;
  className?: string;
}

/** A markdown field with a formatting toolbar and a preview tab. */
export function MarkdownEditor({
  value,
  onValueChange,
  labels,
  renderPreview,
  previewEmpty,
  placeholder,
  id,
  invalid,
  'aria-describedby': describedBy,
  rows = 12,
  className,
}: MarkdownEditorProps) {
  const [tab, setTab] = useState('write');
  const wrapRef = useRef<HTMLDivElement>(null);

  function run(action: MarkdownAction) {
    const field = wrapRef.current?.querySelector('textarea');
    if (!field) return;
    const edit = applyMarkdown(value, field.selectionStart, field.selectionEnd, action);
    onValueChange(edit.text);
    window.requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(edit.start, edit.end);
    });
  }

  return (
    <div className={cn('w-markdown-editor', className)}>
      <Tabs
        label={labels.tabs}
        value={tab}
        onValueChange={setTab}
        items={[
          {
            value: 'write',
            label: labels.write,
            icon: 'pencil-simple',
            content: (
              <div className="w-markdown-editor__write" ref={wrapRef}>
                <div
                  role="toolbar"
                  aria-label={labels.toolbar}
                  className="w-markdown-editor__toolbar"
                >
                  {toolbar.map((tool) => (
                    <IconButton
                      key={tool.action}
                      icon={tool.icon}
                      label={labels.actions[tool.action]}
                      onClick={() => run(tool.action)}
                    />
                  ))}
                </div>
                <Textarea
                  id={id}
                  aria-label={labels.field}
                  aria-describedby={describedBy}
                  invalid={invalid}
                  placeholder={placeholder}
                  rows={rows}
                  value={value}
                  className="w-markdown-editor__field"
                  onChange={(event) => onValueChange(event.target.value)}
                />
              </div>
            ),
          },
          {
            value: 'preview',
            label: labels.preview,
            icon: 'eye',
            content: (
              <div className="w-markdown-editor__preview">
                {value.trim() === '' ? previewEmpty : renderPreview(value)}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
