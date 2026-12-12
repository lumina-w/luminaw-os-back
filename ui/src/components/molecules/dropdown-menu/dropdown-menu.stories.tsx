import type { Meta } from '@storybook/react-vite';
import { DropdownMenu } from '@/components/molecules/dropdown-menu/dropdown-menu';
import { DropdownMenus } from '@/components/molecules/molecules-examples';

const meta = { title: 'Molecules/DropdownMenu', component: DropdownMenu } satisfies Meta;
export default meta;
export const Default = DropdownMenus;
