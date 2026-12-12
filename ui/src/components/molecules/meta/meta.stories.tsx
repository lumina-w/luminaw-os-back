import type { Meta } from '@storybook/react-vite';
import { Meta as MetaLine } from '@/components/molecules/meta/meta';
import { MetaLines } from '@/components/molecules/molecules-examples';

const meta = { title: 'Molecules/Meta', component: MetaLine } satisfies Meta;
export default meta;
export const Default = MetaLines;
