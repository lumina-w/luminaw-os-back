import type { Meta } from '@storybook/react-vite';
import { Logo } from '@/components/molecules/logo/logo';
import { Logos } from '@/components/molecules/molecules-examples';

const meta = { title: 'Molecules/Logo', component: Logo } satisfies Meta;
export default meta;
export const Default = Logos;
