import type { ModuleSearchProps } from '@/components/organisms/module-search/module-search';

/** Story and test data for `ModuleSearch`. */
export const moduleSearchExample: ModuleSearchProps = {
  label: 'Search the app',
  placeholder: 'Go to a module, section or action',
  resultsLabel: 'Results',
  emptyTitle: (query) => `Nothing matches "${query}"`,
  emptyDescription: 'No module, section or action has that name.',
  items: [
    {
      id: 'dashboard',
      label: 'Dashboard',
      category: 'Module',
      icon: 'squares-four',
      href: '#dashboard',
      primary: true,
    },
    {
      id: 'products',
      label: 'Products',
      category: 'Module',
      icon: 'stack',
      href: '#products',
      primary: true,
      keywords: 'catalog portfolio',
    },
    {
      id: 'clients',
      label: 'Clients',
      category: 'Module',
      icon: 'users',
      href: '#clients',
      primary: true,
      keywords: 'customers accounts',
    },
    {
      id: 'pipeline',
      label: 'Sales > Pipeline',
      category: 'Section',
      icon: 'briefcase',
      href: '#pipeline',
      keywords: 'opportunities deals',
    },
    {
      id: 'audit',
      label: 'Governance > Audit log',
      category: 'Section',
      icon: 'shield-check',
      href: '#audit',
      keywords: 'changes history',
    },
    {
      id: 'profile',
      label: 'Profile',
      category: 'Account',
      icon: 'user',
      primary: true,
      onSelect: () => {},
    },
  ],
};
