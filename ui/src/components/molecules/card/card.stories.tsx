import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Modes } from '@/components/story-kit';
import { Card, ProductCard, ArticleCard, ProjectCard } from '@/components/molecules/card/card';
import logo from '@/assets/brands/wavival/logo.webp';

const meta = { title: 'Molecules/Card', component: Card } satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj;
const image = { src: logo, alt: 'Example cover' };
export const Default: Story = {
  render: () => (
    <Modes>
      <Card>
        <h3>Example</h3>
        <p>A short description.</p>
      </Card>
    </Modes>
  ),
};

function ArticleExample({
  featured = false,
  horizontal = false,
  tall = false,
}: {
  featured?: boolean;
  horizontal?: boolean;
  tall?: boolean;
}) {
  const [saved, setSaved] = useState(false);
  return (
    <ArticleCard
      image={image}
      category={{ label: 'Technology', href: '#category' }}
      title="An example article"
      href="#article"
      description="A short introduction to the article."
      author={{ name: 'Ana Torres', meta: 'Editor' }}
      meta={[
        { id: 'date', children: 'December 3, 2026' },
        { id: 'time', children: '6 min read', icon: 'clock' },
      ]}
      featured={featured}
      featuredLabel="Featured"
      readLabel="Read article"
      tall={tall}
      layout={horizontal ? 'horizontal' : 'grid'}
      saved={saved}
      saveLabel={saved ? 'Remove bookmark' : 'Save article'}
      onSave={() => setSaved(!saved)}
    />
  );
}
export const Article: Story = {
  render: () => (
    <Modes stacked>
      <ArticleExample horizontal />
    </Modes>
  ),
};
export const FeaturedArticle: Story = {
  render: () => (
    <Modes stacked>
      <ArticleExample featured />
    </Modes>
  ),
};
export const Product: Story = {
  render: () => (
    <Modes>
      <ProductCard
        image={image}
        status="live"
        statusLabel="Live"
        title="Example product"
        tagline="A platform for your team"
        description="A short product description."
        featuresLabel="Features"
        features={['Manage your work', 'See progress at a glance']}
        chips={[
          { value: 'web', label: 'Web' },
          { value: 'cloud', label: 'Cloud' },
        ]}
        action={{ href: '#product', label: 'Explore product' }}
        note="Available online."
      />
    </Modes>
  ),
};
const brief = [
  { id: 'challenge', label: 'Challenge', content: 'Organize complex work.' },
  { id: 'solution', label: 'Solution', content: 'A focused platform.' },
];
export const Project: Story = {
  render: () => (
    <Modes>
      <ProjectCard
        image={image}
        index={1}
        status="Live"
        title="Example project"
        href="#case"
        linkLabel="Read case study"
        brief={brief}
        stack="Stack: React · TypeScript"
      />
    </Modes>
  ),
};
export const FeaturedProject: Story = {
  render: () => (
    <Modes>
      <ProjectCard
        image={image}
        index={1}
        status="Live"
        title="Example project"
        href="#case"
        linkLabel="Read case study"
        brief={brief}
        stack="Stack: React · TypeScript"
        featured
        featuredLabel="Featured"
      />
    </Modes>
  ),
};
export const WideProject: Story = {
  render: () => (
    <Modes stacked>
      <ProjectCard
        image={image}
        index={1}
        status="Live"
        title="Example project"
        href="#case"
        linkLabel="Read case study"
        brief={brief}
        stack="Stack: React · TypeScript"
        wide
        featured
        featuredLabel="Featured"
      />
    </Modes>
  ),
};
