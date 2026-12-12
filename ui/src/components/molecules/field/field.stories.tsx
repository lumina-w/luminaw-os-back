import type { Meta, StoryObj } from '@storybook/react-vite';
import { Input, Textarea as TextareaControl } from '@/components/atoms/form/form';
import { Select } from '@/components/atoms/select/select';
import { Field } from '@/components/molecules/field/field';
import { SearchField } from '@/components/molecules/search-field/search-field';
import { Modes } from '@/components/story-kit';

const meta = { title: 'Molecules/Field', component: Field } satisfies Meta;
export default meta;
type Story = StoryObj;

const options = [
  { value: 'web', label: 'Website' },
  { value: 'saas', label: 'SaaS' },
];

export const Default: Story = {
  render: () => (
    <Modes>
      <div className="grid w-full gap-5">
        <Field label="Email" helper="We reply within one business day." required>
          {(control) => <Input {...control} type="email" placeholder="you@company.com" />}
        </Field>
        <Field label="Email, filled">
          {(control) => <Input {...control} type="email" defaultValue="ana@example.com" />}
        </Field>
        <Field label="Email, error" error="Enter a valid email address.">
          {(control) => <Input {...control} type="email" defaultValue="ana@" />}
        </Field>
        <Field label="Email, disabled">
          {(control) => (
            <Input
              {...control}
              disabled
              disabledReason="Set by your account"
              defaultValue="ana@example.com"
            />
          )}
        </Field>
      </div>
    </Modes>
  ),
};

export const Search: Story = {
  render: () => (
    <Modes>
      <div className="grid w-full gap-5">
        <Field label="Search">
          {(control) => <SearchField {...control} placeholder="Search posts" shortcut="/" />}
        </Field>
        <Field label="Search, filled">
          {(control) => <SearchField {...control} defaultValue="design system" />}
        </Field>
        <Field label="Search, error" error="Enter at least two characters.">
          {(control) => <SearchField {...control} defaultValue="a" />}
        </Field>
        <Field label="Search, disabled">
          {(control) => (
            <SearchField
              {...control}
              disabled
              disabledReason="Indexing in progress"
              placeholder="Search posts"
            />
          )}
        </Field>
      </div>
    </Modes>
  ),
};

export const Dropdown: Story = {
  render: () => (
    <Modes>
      <div className="grid w-full gap-5">
        <Field label="Service" optionalText="Optional">
          {(control) => (
            <Select
              {...control}
              options={options}
              emptyText="No services available"
              placeholder="Choose a service"
            />
          )}
        </Field>
        <Field label="Service, selected">
          {(control) => (
            <Select
              {...control}
              options={options}
              emptyText="No services available"
              defaultValue="web"
            />
          )}
        </Field>
        <Field label="Service, error" error="Choose a service.">
          {(control) => (
            <Select
              {...control}
              options={options}
              emptyText="No services available"
              placeholder="Choose a service"
            />
          )}
        </Field>
        <Field label="Service, disabled">
          {(control) => (
            <Select
              {...control}
              options={options}
              emptyText="No services available"
              placeholder="Choose a service"
              disabled
              disabledReason="Service is locked"
            />
          )}
        </Field>
      </div>
    </Modes>
  ),
};

export const Textarea: Story = {
  render: () => (
    <Modes>
      <div className="grid w-full gap-5">
        <Field label="Project details">
          {(control) => <TextareaControl {...control} placeholder="Describe your project" />}
        </Field>
        <Field label="Project details, filled">
          {(control) => <TextareaControl {...control} defaultValue="A new website" />}
        </Field>
        <Field label="Project details, error" error="Add more details.">
          {(control) => <TextareaControl {...control} defaultValue="Website" />}
        </Field>
        <Field label="Project details, disabled">
          {(control) => (
            <TextareaControl
              {...control}
              disabled
              disabledReason="Project is closed"
              defaultValue="A new website"
            />
          )}
        </Field>
      </div>
    </Modes>
  ),
};
