import Link from "next/link";
import type { ReactNode } from "react";

export function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand" aria-label="Киноплан, главная">
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
          <span>Киноплан</span>
        </Link>
        {children}
      </div>
    </header>
  );
}
