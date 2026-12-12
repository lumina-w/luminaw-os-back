import type { Meta } from '@storybook/react-vite';
import { Disclosure } from '@/components/molecules/disclosure/disclosure';
import { Disclosures } from '@/components/molecules/molecules-examples';

const meta = { title: 'Molecules/Disclosure', component: Disclosure } satisfies Meta;
export default meta;
export const Default = Disclosures;
