import type { ReactNode } from 'react';

type Props = {
  kicker: string;
  title: ReactNode;
  sub?: ReactNode;
  children: ReactNode;
  foot?: ReactNode;
};

export function AuthShell({ kicker, title, sub, children, foot }: Props) {
  return (
    <section className="auth">
      <div className="container">
        <div className="auth__inner">
          <div className="section-hero__kicker">{kicker}</div>
          <h1 className="auth__h">{title}</h1>
          {sub && <p className="auth__sub">{sub}</p>}
          {children}
          {foot && <p className="auth__foot">{foot}</p>}
        </div>
      </div>
    </section>
  );
}
