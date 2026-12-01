import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="workspace empty-view">
        <div className="heading">
          <h1>Сборка недоступна</h1>
          <p>Проверьте ссылку. Сохранённые сборки доступны 30 дней.</p>
        </div>
        <Link className="button button-primary" href="/">Собрать комплект</Link>
      </main>
    </>
  );
}
