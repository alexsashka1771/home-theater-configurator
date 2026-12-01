import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SystemForm } from "@/components/system-form";
import { getSessionId, getStore, sharedSystemPublishingEnabled } from "@/server/runtime";

export const metadata: Metadata = { title: "Панель систем", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function NewSystemPage() {
  const sessionId = await getSessionId();
  const catalog = await getStore().readCatalog(sessionId);

  return (
    <>
      <SiteHeader><Link className="button button-secondary" href="/systems">Готовые системы</Link></SiteHeader>
      <main className="workspace systems-workspace">
        <div className="heading">
          <h1>Новая система</h1>
          <p>Соберите готовый комплект из товаров каталога.</p>
        </div>
        <SystemForm catalog={catalog} canUseSharedCatalog={sharedSystemPublishingEnabled()} />
      </main>
    </>
  );
}
