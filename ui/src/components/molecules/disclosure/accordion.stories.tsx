import type { Meta } from '@storybook/react-vite';
import { Accordion } from '@/components/molecules/disclosure/disclosure';
import { Accordions } from '@/components/molecules/molecules-examples';

const meta = { title: 'Molecules/Accordion', component: Accordion } satisfies Meta;
export default meta;
export const Default = Accordions;
