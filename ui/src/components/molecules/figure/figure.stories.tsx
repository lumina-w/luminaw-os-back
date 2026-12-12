import type { Meta } from '@storybook/react-vite';
import { Figure } from '@/components/molecules/figure/figure';
import { Figures } from '@/components/molecules/molecules-examples';

const meta = { title: 'Molecules/Figure', component: Figure } satisfies Meta;
export default meta;
export const Default = Figures;
