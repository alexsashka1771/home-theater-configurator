import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Pool } from "pg";
import {
  calculateQuote,
  type BuildSnapshot,
  type Calculation,
  type Catalog,
  type Configuration,
} from "../domain/configurator";
import {
  quoteSystem, systemAppearance, systemFitsRoom, systemItemsFit, type ReadySystem, type SystemDraft,
} from "../domain/ready-systems";

export const SESSION_MAX_AGE = 24 * 60 * 60;
export const BUILD_DAYS = 30;

const sessionPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const tokenPattern = /^[A-Za-z0-9_-]{24}$/;

type StoredBuild = Omit<BuildSnapshot, "expiresAt">;
type Session = { id: string; expiresAt: Date };
type CreateSystemResult =
  | { kind: "created"; id: string }
  | { kind: "catalog" | "incompatible" | "session" };

type SaveResult =
  | { kind: "saved"; token: string }
  | { kind: "stale"; calculation: Calculation }
  | { kind: "invalid" };

export class ConfiguratorStore {
  constructor(private readonly pool: Pool) {}

  async readCatalog(sessionId: string | null): Promise<Catalog> {
    const result = await this.pool.query<Catalog>(`
      WITH session_prices AS (
        SELECT p.item_id, p.price
        FROM demo_prices p
        JOIN demo_sessions s ON s.id = p.session_id
        WHERE s.id = $1 AND s.expires_at > now()
      )
      SELECT ARRAY(
        SELECT jsonb_build_object(
          'id', i.id, 'name', i.name, 'type', i.kind, 'basePrice', i.price,
          'price', COALESCE(p.price, i.price), 'channels', i.channels, 'subOut', i.sub_out, 'subwoofer', i.is_subwoofer
        )
        FROM catalog_items i
        LEFT JOIN session_prices p ON p.item_id = i.id
        ORDER BY i.sort_order
      ) AS items, ARRAY(
        SELECT jsonb_build_object(
          'id', k.id, 'name', k.name, 'description', k.description,
          'slots', jsonb_object_agg(ki.slot, ki.item_id)
        )
        FROM speaker_kits k
        JOIN speaker_kit_items ki ON ki.kit_id = k.id
        GROUP BY k.id
        ORDER BY k.sort_order
      ) AS kits
    `, [sessionId && sessionPattern.test(sessionId) ? sessionId : null]);

    return result.rows[0];
  }

  async openSession(sessionId: string | null): Promise<Session> {
    if (sessionId && sessionPattern.test(sessionId)) {
      const existing = await this.pool.query<Session>(`
        SELECT id, expires_at AS "expiresAt"
        FROM demo_sessions
        WHERE id = $1 AND expires_at > now()
      `, [sessionId]);
      if (existing.rows[0]) return existing.rows[0];
    }

    const inserted = await this.pool.query<Session>(`
      INSERT INTO demo_sessions (id, expires_at)
      VALUES ($1, now() + make_interval(secs => $2))
      RETURNING id, expires_at AS "expiresAt"
    `, [randomUUID(), SESSION_MAX_AGE]);

    return inserted.rows[0];
  }

  async updatePrice(sessionId: string | null, itemId: string, price: number): Promise<boolean> {
    if (!sessionId || !sessionPattern.test(sessionId)) return false;

    const result = await this.pool.query(`
      INSERT INTO demo_prices (session_id, item_id, price)
      SELECT s.id, i.id, $3
      FROM demo_sessions s
      CROSS JOIN catalog_items i
      WHERE s.id = $1 AND s.expires_at > now() AND i.id = $2
      ON CONFLICT (session_id, item_id) DO UPDATE SET price = EXCLUDED.price
    `, [sessionId, itemId, price]);

    return result.rowCount === 1;
  }

  async readReadySystems(sessionId: string | null, systemId: string | null = null): Promise<ReadySystem[]> {
    const result = await this.pool.query<ReadySystem>(`
      SELECT s.id, s.name, s.description, s.scheme, s.min_area AS "minArea", s.max_area AS "maxArea",
        s.receiver_id AS "receiverId", (s.session_id IS NOT NULL) AS "sessionOnly",
        jsonb_build_object(
          'front', s.front_id, 'center', s.center_id, 'surround', s.surround_id, 'rear', s.rear_id, 'sub', s.sub_id
        ) AS slots
      FROM ready_systems s
      WHERE (s.session_id IS NULL OR s.session_id = (
        SELECT id FROM demo_sessions WHERE id = $1 AND expires_at > now()
      )) AND ($2::text IS NULL OR s.id = $2)
      ORDER BY s.created_at, s.id
    `, [sessionId && sessionPattern.test(sessionId) ? sessionId : null, systemId]);
    return result.rows;
  }

  async createReadySystem(draft: SystemDraft, sessionId: string | null): Promise<CreateSystemResult> {
    if (sessionId !== null && !sessionPattern.test(sessionId)) return { kind: "session" };

    const id = "system-" + randomUUID();
    const catalog = await this.readCatalog(null);
    const quote = quoteSystem(catalog, { ...draft, id, sessionOnly: sessionId !== null });
    if (!quote) return { kind: "catalog" };
    if (quote.issue) return { kind: "incompatible" };

    const { slots, name, description, scheme, minArea, maxArea, receiverId } = draft;
    const result = await this.pool.query(`
      INSERT INTO ready_systems
        (id, session_id, name, description, scheme, min_area, max_area, receiver_id,
          front_id, center_id, surround_id, rear_id, sub_id)
      SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13
      WHERE $2::uuid IS NULL OR EXISTS (SELECT 1 FROM demo_sessions WHERE id = $2 AND expires_at > now())
    `, [
      id, sessionId, name, description, scheme, minArea, maxArea, receiverId,
      slots.front, slots.center, slots.surround, slots.rear, slots.sub,
    ]);

    return result.rowCount === 1 ? { kind: "created", id } : { kind: "session" };
  }

  async readConfigurator(configuration: Configuration, sessionId: string | null) {
    const [catalog, ready] = await Promise.all([
      this.readCatalog(sessionId),
      configuration.kitId.startsWith("system-") ? this.readReadySystems(sessionId, configuration.kitId) : [],
    ]);
    const system = ready[0];
    if (configuration.kitId.startsWith("system-")) {
      if (!system || configuration.receiverId !== system.receiverId || configuration.scheme !== system.scheme ||
          !systemFitsRoom(system, configuration) || !systemItemsFit(catalog, system)) return { catalog, calculation: null };
      return {
        catalog,
        calculation: this.prepareQuote({ ...catalog, kits: [system] }, configuration),
        kitName: system.name,
        visualKitId: systemAppearance(system),
      };
    }

    return {
      catalog,
      calculation: this.prepareQuote(catalog, configuration),
      kitName: catalog.kits.find((item) => item.id === configuration.kitId)?.name,
    };
  }

  async readQuote(configuration: Configuration, sessionId: string | null): Promise<Calculation | null> {
    return (await this.readConfigurator(configuration, sessionId)).calculation;
  }

  async saveBuild(
    configuration: Configuration,
    sessionId: string | null,
    revision: string,
  ): Promise<SaveResult> {
    const { calculation, kitName, visualKitId } = await this.readConfigurator(configuration, sessionId);

    if (!calculation || !kitName || calculation.quote.issue) return { kind: "invalid" };
    if (calculation.revision !== revision) return { kind: "stale", calculation };

    const token = randomBytes(18).toString("base64url");
    const snapshot: StoredBuild = { configuration, kitName, visualKitId, quote: calculation.quote };
    await this.pool.query(`
      INSERT INTO saved_builds (token, snapshot, expires_at)
      VALUES ($1, $2, now() + make_interval(days => $3))
    `, [token, JSON.stringify(snapshot), BUILD_DAYS]);

    return { kind: "saved", token };
  }

  async readBuild(token: string): Promise<BuildSnapshot | null> {
    if (!tokenPattern.test(token)) return null;
    const result = await this.pool.query<{ snapshot: StoredBuild; expiresAt: Date }>(`
      SELECT snapshot, expires_at AS "expiresAt"
      FROM saved_builds
      WHERE token = $1 AND expires_at > now()
    `, [token]);
    const row = result.rows[0];
    return row ? { ...row.snapshot, expiresAt: row.expiresAt.toISOString() } : null;
  }

  private prepareQuote(catalog: Catalog, configuration: Configuration): Calculation | null {
    const quote = calculateQuote(catalog, configuration);
    if (!quote) return null;
    const revision = createHash("sha256").update(JSON.stringify({ configuration, quote })).digest("hex");
    return { revision, quote };
  }
}
