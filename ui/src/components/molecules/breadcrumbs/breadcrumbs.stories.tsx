import type { Meta } from '@storybook/react-vite';
import { Breadcrumbs } from '@/components/molecules/breadcrumbs/breadcrumbs';
import { BreadcrumbTrails } from '@/components/molecules/molecules-examples';

const meta = { title: 'Molecules/Breadcrumbs', component: Breadcrumbs } satisfies Meta;
export default meta;
export const Default = BreadcrumbTrails;
