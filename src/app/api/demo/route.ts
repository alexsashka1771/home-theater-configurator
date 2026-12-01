import { MAX_PRICE, isCatalogId, isIntegerBetween } from "@/domain/configurator";
import {
  attachSessionCookie,
  getSessionId,
  getStore,
  readRequest,
  respond,
} from "@/server/runtime";

export async function POST(request: Request) {
  const body = await readRequest(request);
  if (body?.action !== "open") return respond({ message: "Запрос на открытие панели некорректен." }, 400);

  const store = getStore();
  const session = await store.openSession(await getSessionId());
  return attachSessionCookie(respond({ catalog: await store.readCatalog(session.id) }), request, session);
}

export async function PATCH(request: Request) {
  const body = await readRequest(request);
  const itemId = body?.itemId;
  const price = body?.price;
  if (!isCatalogId(itemId) || !isIntegerBetween(price, 0, MAX_PRICE)) {
    return respond({ message: "Укажите компонент и цену от 0 до 10 000 000 ₽." }, 400);
  }

  const sessionId = await getSessionId();
  const store = getStore();
  if (!(await store.updatePrice(sessionId, itemId, price))) {
    return respond({ message: "Цена не сохранена. Откройте панель заново и проверьте компонент." }, 409);
  }
  return respond({ catalog: await store.readCatalog(sessionId) });
}
