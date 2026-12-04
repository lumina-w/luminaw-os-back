import { cn } from '@/lib/cn';
import { TextLink } from '@/components/atoms/text-link/text-link';

export interface BreadcrumbItem {
  label: string;
  /** Omit on the last item: it is the current page. */
  href?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  /** Landmark name; translate it with the page ("Ruta de navegación"). */
  label?: string;
  className?: string;
}

/**
 * Path from the home page to the current one, above the page title (blog post, OS settings).
 * The last item is the current page: plain text with `aria-current="page"`.
 */
export function Breadcrumbs({ items, label = 'Breadcrumb', className }: BreadcrumbsProps) {
  return (
    <nav aria-label={label} className={cn('w-breadcrumbs', className)}>
      <ol className="w-breadcrumbs__list">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li className="w-breadcrumbs__item" key={`${index}-${item.label}`}>
              {last || !item.href ? (
                <span aria-current={last ? 'page' : undefined} className="w-breadcrumbs__current">
                  {item.label}
                </span>
              ) : (
                <TextLink href={item.href} variant="list">
                  {item.label}
                </TextLink>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
