import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export default function MissingSystem() {
  return (
    <>
      <SiteHeader />
      <main className="workspace empty-view">
        <div className="heading">
          <h1>Система недоступна</h1>
          <p>Откройте каталог и подберите систему для вашей комнаты.</p>
        </div>
        <Link className="button button-primary" href="/systems">Вернуться к подбору</Link>
      </main>
    </>
  );
}
