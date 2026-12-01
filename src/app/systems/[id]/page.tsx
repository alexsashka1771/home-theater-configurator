import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Configurator } from "@/components/configurator";
import { isCatalogId } from "@/domain/configurator";
import {
  readSystemFilters, systemAppearance, systemConfiguration, systemFitsRoom, systemSearchQuery, type SystemSearchParams,
} from "@/domain/ready-systems";
import { getSessionId, getStore } from "@/server/runtime";

export const metadata: Metadata = { title: "Готовая система" };
export const dynamic = "force-dynamic";

export default async function SystemPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SystemSearchParams>;
}) {
  const [{ id }, query, sessionId] = await Promise.all([params, searchParams, getSessionId()]);
  const { room, scheme, budget } = readSystemFilters(query);
  if (!isCatalogId(id) || !id.startsWith("system-") || !room || budget === undefined) notFound();

  const store = getStore();
  const [system] = await store.readReadySystems(sessionId, id);
  if (!system || system.scheme !== scheme || !systemFitsRoom(system, room)) notFound();

  const configuration = systemConfiguration(system, room, budget);
  const { catalog, calculation } = await store.readConfigurator(configuration, sessionId);
  if (!calculation || calculation.quote.issue) notFound();

  const filters = systemSearchQuery(room, scheme, budget);
  return <Configurator key={id + "?" + filters} initialCatalog={catalog} initialCalculation={calculation}
    preset={{ configuration, name: system.name, description: system.description, visualKitId: systemAppearance(system), filters }} />;
}
