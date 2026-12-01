export const schemes = ["5.1", "7.1"] as const;
export type Scheme = (typeof schemes)[number];

export const ROOM_MIN = 200;
export const ROOM_MAX = 2000;
export const MAX_BUDGET = 10_000_000_000;
export const MAX_PRICE = 1_000_000_000;

export const roleSlots = {
  "front-left": "front",
  "front-right": "front",
  center: "center",
  "surround-left": "surround",
  "surround-right": "surround",
  subwoofer: "sub",
  "rear-left": "rear",
  "rear-right": "rear",
} as const;

export type SpeakerRole = keyof typeof roleSlots;
export type SpeakerSlot = (typeof roleSlots)[SpeakerRole];

const roles51: readonly SpeakerRole[] = [
  "front-left", "front-right", "center", "surround-left", "surround-right", "subwoofer",
];
export const speakerRoles: Record<Scheme, readonly SpeakerRole[]> = {
  "5.1": roles51,
  "7.1": [...roles51, "rear-left", "rear-right"],
};

export const roleLabels: Record<SpeakerRole, string> = {
  "front-left": "Фронтальная слева",
  "front-right": "Фронтальная справа",
  center: "Центральная",
  "surround-left": "Боковая слева",
  "surround-right": "Боковая справа",
  subwoofer: "Сабвуфер",
  "rear-left": "Задняя слева",
  "rear-right": "Задняя справа",
};

export interface Configuration {
  scheme: Scheme;
  width: number;
  depth: number;
  budget: number;
  kitId: string;
  receiverId: string;
}

export const DEFAULT_CONFIGURATION: Configuration = {
  scheme: "5.1",
  width: 420,
  depth: 560,
  budget: 220_000_00,
  kitId: "studio",
  receiverId: "atlas-av5",
};

type CatalogItemBase = {
  id: string;
  name: string;
  price: number;
  basePrice?: number;
};

export type Receiver = CatalogItemBase & { type: "receiver"; channels: number; subOut: boolean };
export type CatalogItem = Receiver | (CatalogItemBase & { type: "speaker"; subwoofer?: boolean });

export interface SpeakerKit {
  id: string;
  name: string;
  description: string;
  slots: Record<SpeakerSlot, string>;
}

export interface Catalog {
  items: CatalogItem[];
  kits: SpeakerKit[];
}

export interface QuoteLine {
  id: string;
  name: string;
  price: number;
  quantity: number;
  roles: SpeakerRole[];
}

export type CompatibilityIssue = { code: "channels"; needed: number; available: number } | { code: "sub-out" };

export interface Quote {
  lines: QuoteLine[];
  total: number;
  budgetDelta: number;
  issue: CompatibilityIssue | null;
}

export interface Calculation {
  revision: string;
  quote: Quote;
}

export interface BuildSnapshot {
  configuration: Configuration;
  kitName: string;
  visualKitId?: string;
  quote: Quote;
  expiresAt: string;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function isIntegerBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

export function isCatalogId(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9-]{1,64}$/.test(value);
}

export function parseHundredths(value: string): number | null {
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

export function parseConfiguration(value: unknown): Configuration | null {
  if (!isRecord(value)) return null;
  const { scheme, width, depth, budget, kitId, receiverId } = value;
  if ((scheme !== "5.1" && scheme !== "7.1") ||
      !isIntegerBetween(width, ROOM_MIN, ROOM_MAX) ||
      !isIntegerBetween(depth, ROOM_MIN, ROOM_MAX) ||
      !isIntegerBetween(budget, 1, MAX_BUDGET) ||
      !isCatalogId(kitId) ||
      !isCatalogId(receiverId)) return null;
  return { scheme, width, depth, budget, kitId, receiverId };
}

export function calculateQuote(catalog: Catalog, configuration: Configuration): Quote | null {
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  const kit = catalog.kits.find((item) => item.id === configuration.kitId);
  const receiver = items.get(configuration.receiverId);
  if (!kit || receiver?.type !== "receiver") return null;

  const lines = new Map<string, QuoteLine>([
    [receiver.id, { id: receiver.id, name: receiver.name, price: receiver.price, quantity: 1, roles: [] }],
  ]);
  for (const role of speakerRoles[configuration.scheme]) {
    const item = items.get(kit.slots[roleSlots[role]]);
    if (item?.type !== "speaker") return null;
    const line = lines.get(item.id);
    if (line) {
      line.roles.push(role);
      line.quantity++;
    } else {
      lines.set(item.id, { id: item.id, name: item.name, price: item.price, quantity: 1, roles: [role] });
    }
  }

  const quoteLines = Array.from(lines.values());
  const total = quoteLines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const needed = configuration.scheme === "7.1" ? 7 : 5;
  let issue: CompatibilityIssue | null = null;
  if (receiver.channels < needed) {
    issue = { code: "channels", needed, available: receiver.channels };
  } else if (!receiver.subOut) {
    issue = { code: "sub-out" };
  }

  return { lines: quoteLines, total, budgetDelta: configuration.budget - total, issue };
}

const numberFormat = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });

export function formatMoney(kopecks: number): string {
  return numberFormat.format(kopecks / 100) + "\u00a0₽";
}

export function formatMeters(centimeters: number): string {
  return numberFormat.format(centimeters / 100) + "\u00a0м";
}
