import { Checkbox, Field, Select, Text } from '@lumina-w/w-ui';
import { useLanguage } from '../../contexts/LanguageContext';
import type { Grants, InvitableRole, Product, Section } from '../../types/api';

/** Mirrors governance/roles.py: the sections each role may be granted and where it may request changes. */
export const ROLE_SECTIONS: Record<InvitableRole, Section[]> = {
  development: ['catalog', 'technical', 'commercial'],
  commercial: ['catalog', 'commercial'],
  read_only: ['catalog', 'technical', 'commercial'],
};
export const DEFAULT_SECTIONS: Record<InvitableRole, Section[]> = {
  development: ['catalog', 'technical'],
  commercial: ['catalog', 'commercial'],
  read_only: ['catalog'],
};
const CAN_REQUEST: InvitableRole[] = ['development', 'commercial'];

type GrantsFieldsProps = {
  value: Grants;
  products: Product[];
  onChange: (next: Grants) => void;
};

export function GrantsFields({ value, products, onChange }: GrantsFieldsProps) {
  const { t } = useLanguage();
  const p = t.people;

  function setRole(role: InvitableRole) {
    onChange({
      ...value,
      role,
      sections: DEFAULT_SECTIONS[role],
      can_request_changes: CAN_REQUEST.includes(role) && value.can_request_changes,
    });
  }

  function toggle<T>(list: T[], item: T, on: boolean) {
    return on ? [...list.filter((entry) => entry !== item), item] : list.filter((e) => e !== item);
  }

  return (
    <div className="grid gap-(--w-space-4)">
      <Field label={p.role} required>
        {(control) => (
          <Select
            {...control}
            name="role"
            options={(Object.keys(ROLE_SECTIONS) as InvitableRole[]).map((role) => ({
              value: role,
              label: t.profile.roles[role],
            }))}
            emptyText={t.common.noOptions}
            value={value.role}
            onValueChange={(role) => setRole(role as InvitableRole)}
          />
        )}
      </Field>
      <fieldset className="grid gap-(--w-space-2)">
        <legend>
          <Text as="span" variant="label-md">
            {p.sections}
          </Text>
        </legend>
        <div className="flex flex-wrap gap-(--w-space-4)">
          {ROLE_SECTIONS[value.role].map((section) => (
            <Checkbox
              key={section}
              name={`section-${section}`}
              checked={value.sections.includes(section)}
              onChange={(event) =>
                onChange({
                  ...value,
                  sections: toggle(value.sections, section, event.target.checked),
                })
              }
            >
              {p.sectionNames[section]}
            </Checkbox>
          ))}
        </div>
      </fieldset>
      <fieldset className="grid gap-(--w-space-2)">
        <legend>
          <Text as="span" variant="label-md">
            {p.products}
          </Text>
        </legend>
        {products.length === 0 ? (
          <Text variant="body-sm" tone="secondary">
            {t.common.noOptions}
          </Text>
        ) : (
          <div className="flex flex-wrap gap-(--w-space-4)">
            {products.map((product) => (
              <Checkbox
                key={product.id}
                name={`product-${product.id}`}
                checked={value.products.includes(product.id)}
                onChange={(event) =>
                  onChange({
                    ...value,
                    products: toggle(value.products, product.id, event.target.checked),
                  })
                }
              >
                {product.name}
              </Checkbox>
            ))}
          </div>
        )}
      </fieldset>
      {CAN_REQUEST.includes(value.role) && (
        <Checkbox
          name="can_request_changes"
          checked={value.can_request_changes}
          onChange={(event) => onChange({ ...value, can_request_changes: event.target.checked })}
        >
          {p.canRequestChanges}
        </Checkbox>
      )}
    </div>
  );
}
