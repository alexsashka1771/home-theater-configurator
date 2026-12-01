import { parseConfiguration } from "@/domain/configurator";
import { getSessionId, getStore, readRequest, respond } from "@/server/runtime";

export async function POST(request: Request) {
  const body = await readRequest(request);
  const configuration = parseConfiguration(body?.configuration);
  if (!configuration) return respond({ message: "Проверьте размеры комнаты и бюджет." }, 400);

  const calculation = await getStore().readQuote(configuration, await getSessionId());
  return calculation
    ? respond({ calculation })
    : respond({ message: "Компонент отсутствует в каталоге." }, 404);
}
