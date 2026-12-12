import type { Meta } from '@storybook/react-vite';
import { CodeBlock } from '@/components/molecules/code-block/code-block';
import { CodeBlocks } from '@/components/molecules/molecules-examples';

const meta = { title: 'Molecules/CodeBlock', component: CodeBlock } satisfies Meta;
export default meta;
export const Default = CodeBlocks;
