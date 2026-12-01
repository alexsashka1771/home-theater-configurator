import { Configurator } from "@/components/configurator";
import { DEFAULT_CONFIGURATION } from "@/domain/configurator";
import { getSessionId, getStore } from "@/server/runtime";

export const dynamic = "force-dynamic";

export default async function Home() {
  const sessionId = await getSessionId();
  const { catalog, calculation } = await getStore().readConfigurator(DEFAULT_CONFIGURATION, sessionId);
  return <Configurator initialCatalog={catalog} initialCalculation={calculation} />;
}
