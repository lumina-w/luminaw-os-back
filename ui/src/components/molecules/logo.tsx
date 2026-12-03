import type { ReactNode } from 'react';
import type { BrandName } from '../../brands';
import { cn } from '../../lib/cn';

export type LogoSize = 'sm' | 'md';

export interface LogoProps {
  brand: BrandName;
  /**
   * URL of the brand mark, usually `@lumina-w/w-ui/brands/<brand>/icon-192.png`; files are
   * not bundled into JavaScript.
   */
  src: string;
  /** Product after the brand, behind a divider ("Blog", "OS"). */
  product?: ReactNode;
  size?: LogoSize;
  /** Makes the lockup a link (home). */
  href?: string;
  className?: string;
}

export const brandNames: Record<BrandName, string> = {
  wavival: 'wavival',
  'lumina-w': 'Lúmina W',
};

/** Mark plus wordmark, for headers and footers. */
export function Logo({ brand, src, product, size = 'md', href, className }: LogoProps) {
  const content = (
    <>
      <img alt="" className="w-logo__mark" src={src} />
      <span className="w-logo__wordmark">{brandNames[brand]}</span>
      {product && (
        <>
          <span aria-hidden="true" className="w-logo__divider" />{' '}
          <span className="w-logo__product">{product}</span>
        </>
      )}
    </>
  );
  const classes = cn('w-logo', `w-logo--${size}`, className);
  if (href) {
    return (
      <a className={classes} href={href}>
        {content}
      </a>
    );
  }
  return <span className={classes}>{content}</span>;
}
