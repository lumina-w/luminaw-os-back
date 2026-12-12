import type { Meta, StoryObj } from '@storybook/react-vite';
import { ModuleSearch } from '@/components/organisms/module-search/module-search';
import { moduleSearchExample } from '@/components/organisms/module-search/module-search-example';

const meta = {
  title: 'Organisms/ModuleSearch',
  component: ModuleSearch,
} satisfies Meta<typeof ModuleSearch>;
export default meta;
type Story = StoryObj<typeof ModuleSearch>;

/** The search icon opens the modal; Ctrl+K (⌘K) works on the light surface. */
export const Default: Story = {
  render: () => (
    <div className="grid gap-4">
      {(['light', 'dark'] as const).map((surface) => (
        <section key={surface} aria-label={`${surface} surface`} data-surface={surface}>
          <ModuleSearch {...moduleSearchExample} shortcut={surface === 'light'} />
        </section>
      ))}
    </div>
  ),
};
