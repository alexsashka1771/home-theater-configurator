import { parseSystemDraft } from "@/domain/ready-systems";
import { canPublishSharedSystem, getSessionId, getStore, readRequest, respond } from "@/server/runtime";

export async function POST(request: Request) {
  const body = await readRequest(request);
  const draft = parseSystemDraft(body?.system);
  const scope = body?.scope;
  if (!draft || (scope !== "session" && scope !== "catalog")) {
    return respond({ message: "Проверьте название, диапазон площади и выбранные товары." }, 400);
  }
  if (scope === "catalog" && !canPublishSharedSystem(request)) {
    return respond({ message: "Для общего каталога требуется действующий ключ администратора." }, 403);
  }

  const sessionId = scope === "session" ? await getSessionId() : null;
  if (scope === "session" && !sessionId) {
    return respond({ message: "Откройте демо-сессию перед сохранением." }, 409);
  }

  const result = await getStore().createReadySystem(draft, sessionId);
  if (result.kind === "created") return respond({ id: result.id }, 201);
  return respond({ message: {
    catalog: "Проверьте товары. Сабвуфер и колонки выбираются для своих ролей.",
    incompatible: "Ресиверу не хватает каналов или выхода для сабвуфера.",
    session: "Срок демо-сессии истёк. Повторите сохранение.",
  }[result.kind] }, result.kind === "session" ? 409 : 422);
}
