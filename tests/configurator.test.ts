import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calculateQuote,
  parseConfiguration,
  parseHundredths,
  type Catalog,
  type Configuration,
} from "../src/domain/configurator";
import { getRoomLayout } from "../src/domain/room";

const catalog: Catalog = {
  items: [
    { id: "av5", name: "AV5", type: "receiver", price: 120_000, channels: 5, subOut: true },
    { id: "av7", name: "AV7", type: "receiver", price: 180_000, channels: 7, subOut: true },
    { id: "av7-dry", name: "AV7 Dry", type: "receiver", price: 80_000, channels: 7, subOut: false },
    { id: "front", name: "Front", type: "speaker", price: 32_000 },
    { id: "center", name: "Center", type: "speaker", price: 34_000 },
    { id: "side", name: "Side", type: "speaker", price: 24_000 },
    { id: "sub", name: "Sub", type: "speaker", price: 65_000 },
  ],
  kits: [
    { id: "compact", name: "Compact", description: "Compact speakers", slots: {
      front: "front", center: "center", surround: "side", rear: "side", sub: "sub",
    } },
  ],
};

const config: Configuration = {
  scheme: "5.1", width: 420, depth: 560, budget: 320_000, kitId: "compact", receiverId: "av5",
};

test("a 5.1 quote prices two fronts, two surrounds, a center and a subwoofer", () => {
  const quote = calculateQuote(catalog, config);
  assert.ok(quote);
  assert.deepEqual(quote.lines.map(({ quantity }) => quantity), [1, 2, 1, 2, 1]);
  assert.equal(quote.total, 331_000);
  assert.equal(quote.budgetDelta, -11_000);
  assert.equal(quote.issue, null);
});

test("a five-channel receiver explains why it cannot drive 7.1", () => {
  const quote = calculateQuote(catalog, { ...config, scheme: "7.1" });
  assert.deepEqual(quote?.issue, { code: "channels", needed: 7, available: 5 });
});

test("7.1 adds two rear speakers and flags a receiver without a subwoofer output", () => {
  const configured = { ...config, scheme: "7.1" as const };
  const quote = calculateQuote(catalog, { ...configured, receiverId: "av7" });
  assert.equal(quote?.issue, null);
  assert.equal(quote?.lines.find(({ id }) => id === "side")?.quantity, 4);
  assert.equal(quote?.total, 439_000);
  assert.deepEqual(calculateQuote(catalog, { ...configured, receiverId: "av7-dry" })?.issue, {
    code: "sub-out",
  });
});

test("input validation rejects invalid dimensions, budgets and unknown selections", () => {
  assert.deepEqual(parseConfiguration(config), config);
  assert.equal(parseConfiguration({ ...config, width: 199 }), null);
  assert.equal(parseConfiguration({ ...config, budget: 1.5 }), null);
  assert.equal(parseConfiguration({ ...config, scheme: "9.1" }), null);
  assert.equal(calculateQuote(catalog, { ...config, kitId: "missing" }), null);
  assert.equal(parseHundredths("4,25"), 425);
  assert.equal(parseHundredths("4.259"), null);
  assert.equal(parseHundredths("1e6"), null);
});

test("the room and speaker positions use the entered dimensions and the selected scheme", () => {
  const small = getRoomLayout(config);
  const large = getRoomLayout({ ...config, scheme: "7.1", width: 600 });
  assert.equal(small.width, 4.2);
  assert.equal(small.speakers.length, 6);
  assert.equal(large.width, 6);
  assert.equal(large.speakers.length, 8);
  assert.equal(large.speakers.filter(({ role }) => role === "rear-left" || role === "rear-right").length, 2);
  assert.ok(Math.abs(large.speakers[0].x) > Math.abs(small.speakers[0].x));
  const shallow = getRoomLayout({ ...config, width: 2000, depth: 200 });
  assert.equal(shallow.screenWidth, 1.32);
  assert.ok(shallow.screenZ > -shallow.depth / 2);
});
