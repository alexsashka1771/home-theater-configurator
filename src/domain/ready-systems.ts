import {
  DEFAULT_CONFIGURATION, MAX_BUDGET, ROOM_MAX, ROOM_MIN, calculateQuote, isCatalogId, isIntegerBetween, isRecord, parseHundredths,
  type Catalog, type Configuration, type Scheme, type SpeakerKit,
} from "./configurator";

export const MIN_SYSTEM_AREA = 400;
export const MAX_SYSTEM_AREA = 40_000;

export interface SystemDraft extends Omit<SpeakerKit, "id"> {
  scheme: Scheme;
  minArea: number;
  maxArea: number;
  receiverId: string;
}

export interface ReadySystem extends SystemDraft {
  id: string;
  sessionOnly: boolean;
}

type Room = Pick<Configuration, "width" | "depth">;
export interface SystemOffer {
  id: string;
  name: string;
  description: string;
  scheme: Scheme;
  minArea: number;
  maxArea: number;
  total: number;
  sessionOnly: boolean;
}

export function parseSystemDraft(value: unknown): SystemDraft | null {
  if (!isRecord(value)) return null;
  const { scheme, minArea, maxArea, receiverId, slots } = value;
  const name = typeof value.name === "string" ? value.name.trim() : "";
  const description = typeof value.description === "string" ? value.description.trim() : "";
  const nameLength = [...name].length;
  if (nameLength < 3 || nameLength > 64 || [...description].length > 160 ||
      name.includes("\0") || description.includes("\0") ||
      (scheme !== "5.1" && scheme !== "7.1") ||
      !isIntegerBetween(minArea, MIN_SYSTEM_AREA, MAX_SYSTEM_AREA) ||
      !isIntegerBetween(maxArea, minArea, MAX_SYSTEM_AREA) ||
      !isCatalogId(receiverId) || !isRecord(slots)) return null;

  const { front, center, surround, sub } = slots;
  const rear = scheme === "7.1" ? slots.rear : surround;
  if (!isCatalogId(front) || !isCatalogId(center) || !isCatalogId(surround) ||
      !isCatalogId(rear) || !isCatalogId(sub)) return null;

  return { name, description, scheme, minArea, maxArea, receiverId, slots: { front, center, surround, rear, sub } };
}

export function systemFitsRoom(system: Pick<ReadySystem, "minArea" | "maxArea">, room: Room) {
  return isIntegerBetween(room.width * room.depth, system.minArea * 100, system.maxArea * 100);
}

export function systemConfiguration(system: ReadySystem, room: Room, budget: number): Configuration {
  return { scheme: system.scheme, width: room.width, depth: room.depth, budget, kitId: system.id, receiverId: system.receiverId };
}

export type SystemSearchParams = Record<string, string | string[] | undefined>;

export function readSystemFilters(query: SystemSearchParams) {
  const width = typeof query.width === "string" ? parseHundredths(query.width) : null;
  const depth = typeof query.depth === "string" ? parseHundredths(query.depth) : null;
  const room = isIntegerBetween(width, ROOM_MIN, ROOM_MAX) && isIntegerBetween(depth, ROOM_MIN, ROOM_MAX)
    ? { width, depth } : undefined;
  const scheme: Scheme | undefined = room && (query.scheme === "5.1" || query.scheme === "7.1") ? query.scheme : undefined;
  const amount = typeof query.budget === "string" ? parseHundredths(query.budget) : null;
  const budget = scheme && isIntegerBetween(amount, 1, MAX_BUDGET) ? amount : undefined;
  return { room, scheme, budget };
}

export function systemSearchQuery(room: Room, scheme?: Scheme, budget?: number) {
  const query = new URLSearchParams({ width: String(room.width / 100), depth: String(room.depth / 100) });
  if (scheme) query.set("scheme", scheme);
  if (budget !== undefined) query.set("budget", String(budget / 100));
  return query.toString();
}

export function systemAppearance(system: ReadySystem) {
  return system.slots.front === "arc-f3" ? "reference" : "studio";
}

export function systemItemsFit(catalog: Catalog, system: SystemDraft) {
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  return items.get(system.receiverId)?.type === "receiver" &&
    Object.entries(system.slots).every(([slot, id]) => {
      const item = items.get(id);
      return item?.type === "speaker" && Boolean(item.subwoofer) === (slot === "sub");
    });
}

export function quoteSystem(catalog: Catalog, system: ReadySystem) {
  if (!systemItemsFit(catalog, system)) return null;
  return calculateQuote({ ...catalog, kits: [system] }, systemConfiguration(
    system, { width: DEFAULT_CONFIGURATION.width, depth: DEFAULT_CONFIGURATION.depth }, DEFAULT_CONFIGURATION.budget,
  ));
}

export function systemOffer(catalog: Catalog, system: ReadySystem): SystemOffer | null {
  const quote = quoteSystem(catalog, system);
  if (!quote || quote.issue) return null;
  const { id, name, description, scheme, minArea, maxArea, sessionOnly } = system;
  return { id, name, description, scheme, minArea, maxArea, total: quote.total, sessionOnly };
}

export function filterSystemOffers(offers: SystemOffer[], filters: { room: Room; scheme?: Scheme; budget?: number }) {
  const { room, scheme, budget } = filters;
  return offers.filter((offer) =>
    systemFitsRoom(offer, room) &&
    (scheme === undefined || offer.scheme === scheme) &&
    (budget === undefined || offer.total <= budget)
  );
}
