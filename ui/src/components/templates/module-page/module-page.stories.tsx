import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/atoms/button/button';
import { TextLink } from '@/components/atoms/text-link/text-link';
import { EmptyState } from '@/components/molecules/empty-state/empty-state';
import { Notice } from '@/components/molecules/notice/notice';
import { Row } from '@/components/molecules/row/row';
import { Tabs } from '@/components/molecules/tabs/tabs';
import { PageHeader } from '@/components/organisms/page-header/page-header';
import { Modes } from '@/components/story-kit';
import { ModulePage } from '@/components/templates/module-page/module-page';

const meta = {
  title: 'Templates/ModulePage',
  component: ModulePage,
  parameters: { layout: 'fullscreen' },
  args: { children: null },
} satisfies Meta<typeof ModulePage>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Header, a notice, the module's tabs and a help link; the product picks the tabs and their order. */
export const Default: Story = {
  render: () => (
    <Modes stacked>
      <ModulePage
        header={
          <PageHeader
            eyebrow="Comercial"
            title="CRM"
            description="De prospecto a creador."
            actions={<Button icon="plus">Crear oportunidad</Button>}
          />
        }
        notices={<Notice tone="warning">Dos seguimientos vencieron ayer.</Notice>}
        footer={<TextLink href="#help">Cómo funciona el CRM</TextLink>}
      >
        <Tabs
          label="Secciones del CRM"
          items={[
            {
              value: 'pipeline',
              label: 'Embudo',
              icon: 'stack',
              content: <Row label="En conversación">12</Row>,
            },
            {
              value: 'creators',
              label: 'Creadores',
              icon: 'users',
              content: <EmptyState title="Aún no hay creadores" />,
            },
          ]}
        />
      </ModulePage>
    </Modes>
  ),
};
