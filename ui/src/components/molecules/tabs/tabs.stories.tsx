import type { Meta } from '@storybook/react-vite';
import { Tabs } from '@/components/molecules/tabs/tabs';
import { TabSets } from '@/components/molecules/molecules-examples';

const meta = { title: 'Molecules/Tabs', component: Tabs } satisfies Meta;
export default meta;
export const Default = TabSets;
