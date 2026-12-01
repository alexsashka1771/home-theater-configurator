import type { Metadata } from "next";
import "@fontsource-variable/source-sans-3";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource/ibm-plex-mono/400.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Киноплан — конфигуратор домашнего кинотеатра", template: "%s · Киноплан" },
  description: "План комнаты, подбор акустики 5.1 и 7.1 и ссылка на готовую сборку.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
