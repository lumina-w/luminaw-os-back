import type { Meta } from '@storybook/react-vite';
import { SegmentedFilter } from '@/components/molecules/segmented-filter/segmented-filter';
import { SegmentedFilters } from '@/components/molecules/molecules-examples';

const meta = { title: 'Molecules/SegmentedFilter', component: SegmentedFilter } satisfies Meta;
export default meta;
export const Default = SegmentedFilters;
