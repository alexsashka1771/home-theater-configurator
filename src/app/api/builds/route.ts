import { parseConfiguration } from "@/domain/configurator";
import { getSessionId, getStore, readRequest, respond } from "@/server/runtime";

export async function POST(request: Request) {
  const body = await readRequest(request);
  const configuration = parseConfiguration(body?.configuration);
  const revision = body?.revision;
  if (!configuration || typeof revision !== "string" || !/^[a-f0-9]{64}$/.test(revision)) {
    return respond({ message: "Сначала получите расчёт комплекта." }, 400);
  }

  const result = await getStore().saveBuild(configuration, await getSessionId(), revision);
  if (result.kind === "saved") return respond({ path: "/build/" + result.token }, 201);
  if (result.kind === "stale") {
    return respond({ calculation: result.calculation, message: "Цена изменилась. Проверьте новый расчёт и сохраните сборку ещё раз." }, 409);
  }
  return respond({ message: "Сохранить можно совместимый комплект из каталога." }, 422);
}
