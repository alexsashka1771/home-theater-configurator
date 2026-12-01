import assert from "node:assert/strict";
import { after, test } from "node:test";
import { Pool } from "pg";
import { DEFAULT_CONFIGURATION } from "../src/domain/configurator";
import { ConfiguratorStore } from "../src/server/store";
import {
  filterSystemOffers, parseSystemDraft, systemOffer,
} from "../src/domain/ready-systems";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("TEST_DATABASE_URL is required for database integration tests");
const pool = new Pool({ connectionString: url });
const store = new ConfiguratorStore(pool);
after(() => pool.end());

test("the seed provides a 5.1 quote and two distinct kit prices", async () => {
  const catalog = await store.readCatalog(null);
  assert.equal(catalog.kits.length, 2);
  const first = await store.readQuote(DEFAULT_CONFIGURATION, null);
  const second = await store.readQuote({ ...DEFAULT_CONFIGURATION, kitId: "reference" }, null);
  assert.ok(first && second);
  assert.equal(first.quote.issue, null);
  assert.notEqual(first.quote.total, second.quote.total);
});

test("session prices are isolated, a stale quote returns the new sum, and saved snapshots stay stable", async () => {
  const first = await store.openSession(null);
  const second = await store.openSession(null);
  assert.equal((await store.openSession(first.id)).id, first.id);
  const baseline = await store.readQuote(DEFAULT_CONFIGURATION, first.id);
  assert.ok(baseline);
  const initial = await store.saveBuild(DEFAULT_CONFIGURATION, first.id, baseline.revision);
  assert.equal(initial.kind, "saved");
  if (initial.kind !== "saved") return;

  const receiver = baseline.quote.lines[0];
  assert.equal(await store.updatePrice(first.id, receiver.id, receiver.price + 100_000), true);
  assert.equal(await store.updatePrice(first.id, "unknown", 0), false);

  const stale = await store.saveBuild(DEFAULT_CONFIGURATION, first.id, baseline.revision);
  assert.equal(stale.kind, "stale");
  if (stale.kind !== "stale") return;
  assert.equal(stale.calculation.quote.total, baseline.quote.total + 100_000);
  assert.equal((await store.readQuote(DEFAULT_CONFIGURATION, second.id))?.revision, baseline.revision);
  assert.equal((await store.readQuote(DEFAULT_CONFIGURATION, null))?.revision, baseline.revision);

  const updated = await store.saveBuild(DEFAULT_CONFIGURATION, first.id, stale.calculation.revision);
  assert.equal(updated.kind, "saved");
  if (updated.kind !== "saved") return;
  assert.equal((await store.readBuild(initial.token))?.quote.total, baseline.quote.total);
  assert.equal((await store.readBuild(updated.token))?.quote.total, baseline.quote.total + 100_000);

  await pool.query("UPDATE saved_builds SET expires_at = now() - interval '1 second' WHERE token = $1", [updated.token]);
  assert.equal(await store.readBuild(updated.token), null);
  await pool.query("UPDATE demo_sessions SET expires_at = now() - interval '1 second' WHERE id = $1", [first.id]);
  assert.equal(await store.updatePrice(first.id, receiver.id, 0), false);
  assert.equal((await store.readQuote(DEFAULT_CONFIGURATION, first.id))?.revision, baseline.revision);
  assert.equal((await store.readBuild(initial.token))?.quote.total, baseline.quote.total);
});

test("an incompatible 7.1 quote cannot be saved on the server", async () => {
  const config = { ...DEFAULT_CONFIGURATION, scheme: "7.1" as const };
  const calculation = await store.readQuote(config, null);
  assert.ok(calculation);
  assert.equal(calculation.quote.issue?.code, "channels");
  assert.deepEqual(await store.saveBuild(config, null, calculation.revision), { kind: "invalid" });
});

const authoredSystem = {
  name: "Session 7.1", description: "Individual products", scheme: "7.1" as const,
  minArea: 1500, maxArea: 3500, receiverId: "atlas-av7",
  slots: { front: "arc-f3", center: "arc-c2", surround: "vale-r1", rear: "arc-r2", sub: "arc-sub10" },
};

test("ready systems filter in order by room, scheme and exact price", async () => {
  const [catalog, systems] = await Promise.all([store.readCatalog(null), store.readReadySystems(null)]);
  const offers = systems.flatMap((system) => systemOffer(catalog, system) ?? []);
  const room = { width: 420, depth: 560 };
  assert.ok(offers.some((offer) => offer.scheme === "5.1"));
  assert.ok(offers.some((offer) => offer.scheme === "7.1"));
  const nearby = filterSystemOffers(offers, { room });
  assert.ok(nearby.every((offer) => offer.minArea <= 2352 && offer.maxArea >= 2352));
  const byScheme = filterSystemOffers(offers, { room, scheme: "7.1" });
  assert.ok(byScheme.length > 0 && byScheme.every((offer) => offer.scheme === "7.1"));
  const lowest = Math.min(...byScheme.map((offer) => offer.total));
  assert.deepEqual(filterSystemOffers(offers, { room, scheme: "7.1", budget: lowest - 1 }), []);
  assert.ok(filterSystemOffers(offers, { room, scheme: "7.1", budget: lowest }).length > 0);
  assert.equal(parseSystemDraft({ ...authoredSystem, minArea: 4000 }), null);
  assert.equal(parseSystemDraft({ ...authoredSystem, name: "🎬a" }), null);
  assert.equal(parseSystemDraft({ ...authoredSystem, slots: { ...authoredSystem.slots, rear: undefined } }), null);
});

test("admin composition validates individual catalog items and session drafts stay isolated", async () => {
  const first = await store.openSession(null);
  const second = await store.openSession(null);
  assert.deepEqual(await store.createReadySystem({ ...authoredSystem, receiverId: "atlas-av5" }, first.id), {
    kind: "incompatible",
  });
  assert.deepEqual(await store.createReadySystem({
    ...authoredSystem, slots: { ...authoredSystem.slots, front: "atlas-av7" },
  }, first.id), { kind: "catalog" });
  assert.deepEqual(await store.createReadySystem({
    ...authoredSystem, slots: { ...authoredSystem.slots, sub: "vale-s2" },
  }, first.id), { kind: "catalog" });
  assert.deepEqual(await store.createReadySystem({
    ...authoredSystem, slots: { ...authoredSystem.slots, front: "vale-sub8" },
  }, first.id), { kind: "catalog" });
  const created = await store.createReadySystem(authoredSystem, first.id);
  assert.equal(created.kind, "created");
  if (created.kind !== "created") return;
  assert.ok((await store.readReadySystems(first.id)).some((system) => system.id === created.id));
  assert.ok(!(await store.readReadySystems(second.id)).some((system) => system.id === created.id));
  assert.ok(!(await store.readReadySystems(null)).some((system) => system.id === created.id));

  const configuration = {
    ...DEFAULT_CONFIGURATION, scheme: "7.1" as const, receiverId: "atlas-av7", kitId: created.id, budget: 50_000_000,
  };
  assert.equal(await store.readQuote(configuration, second.id), null);
  assert.equal(await store.readQuote({ ...configuration, width: 2000 }, first.id), null);
  assert.equal(await store.readQuote({ ...configuration, receiverId: "atlas-av5" }, first.id), null);
  const calculation = await store.readQuote(configuration, first.id);
  assert.ok(calculation);
  assert.equal(calculation.quote.lines.find((line) => line.id === "arc-r2")?.quantity, 2);
  const snapshot = await store.saveBuild(configuration, first.id, calculation.revision);
  assert.equal(snapshot.kind, "saved");
  if (snapshot.kind !== "saved") return;
  const shared = await store.readBuild(snapshot.token);
  assert.equal(shared?.kitName, authoredSystem.name);
  assert.equal(shared?.visualKitId, "reference");
  await pool.query("UPDATE demo_sessions SET expires_at = now() - interval '1 second' WHERE id = $1", [first.id]);
  assert.ok(!(await store.readReadySystems(first.id)).some((system) => system.id === created.id));
  assert.equal((await store.readBuild(snapshot.token))?.quote.total, calculation.quote.total);
});
