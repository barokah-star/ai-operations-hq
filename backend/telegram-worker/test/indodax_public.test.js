import test from "node:test";
import assert from "node:assert/strict";
import {
  fetchIndodax24hTicker,
  normalizeIndodax24hTicker,
  INDODAX_PUBLIC_MARKET_DATA,
} from "../src/indodax-public.js";

const NOW = 1_800_000_000_000;
const fixture = (overrides = {}) => ({
  symbol: "BTCIDR",
  priceChange: "-120000",
  priceChangePercent: "-0.001",
  lastPrice: "1000000000",
  bidPrice: "999000000",
  askPrice: "1001000000",
  highPrice: "1010000000",
  lowPrice: "980000000",
  volume: "12.5",
  quoteVolume: "12500000000",
  closeTime: NOW - 1_000,
  ...overrides,
});

test("normalizes valid INDODAX 24h ticker and preserves provenance", () => {
  const result = normalizeIndodax24hTicker(fixture(), {
    symbol: "BTCIDR",
    receivedAt: NOW,
  });
  assert.equal(result.source, "INDODAX");
  assert.equal(result.endpoint, "/api/v2/ticker/24hr");
  assert.equal(result.symbol, "BTCIDR");
  assert.equal(result.quoteAsset, "IDR");
  assert.equal(result.lastPrice, 1_000_000_000);
  assert.equal(result.sourceTimestamp, NOW - 1_000);
  assert.equal(result.receivedAt, NOW);
  assert.equal(result.ageMs, 1_000);
  assert.equal(result.freshness, "FRESH");
});

test("rejects stale, future, malformed, and mismatched market data", () => {
  assert.throws(() => normalizeIndodax24hTicker(
    fixture({ closeTime: NOW - 120_000 }),
    { symbol: "BTCIDR", receivedAt: NOW, maxAgeMs: 90_000 }
  ), /INDODAX_STALE_DATA/);
  assert.throws(() => normalizeIndodax24hTicker(
    fixture({ closeTime: NOW + 10_000 }),
    { symbol: "BTCIDR", receivedAt: NOW }
  ), /INDODAX_SOURCE_TIMESTAMP_IN_FUTURE/);
  assert.throws(() => normalizeIndodax24hTicker(
    fixture({ lastPrice: "0" }),
    { symbol: "BTCIDR", receivedAt: NOW }
  ), /INDODAX_INVALID_FIELD:lastPrice/);
  assert.throws(() => normalizeIndodax24hTicker(
    fixture({ symbol: "ETHIDR" }),
    { symbol: "BTCIDR", receivedAt: NOW }
  ), /INDODAX_SYMBOL_MISMATCH/);
});

test("rejects invalid symbols before making a network request", async () => {
  let called = false;
  await assert.rejects(
    fetchIndodax24hTicker("BTC/IDR", {
      fetchImpl: async () => { called = true; },
    }),
    /INDODAX_INVALID_SYMBOL/
  );
  assert.equal(called, false);
});

test("fetches only the public read-only ticker endpoint", async () => {
  let requestedUrl = "";
  const result = await fetchIndodax24hTicker("BTCIDR", {
    now: () => NOW,
    fetchImpl: async (url, init) => {
      requestedUrl = url;
      assert.equal(init.method, "GET");
      assert.equal(init.headers.accept, "application/json");
      return {
        ok: true,
        json: async () => fixture(),
      };
    },
  });
  assert.match(requestedUrl, /^https:\/\/api\.indodax\.com\/api\/v2\/ticker\/24hr\?symbol=BTCIDR$/);
  assert.equal(result.symbol, "BTCIDR");
});

test("surfaces HTTP failures without treating them as market data", async () => {
  await assert.rejects(
    fetchIndodax24hTicker("BTCIDR", {
      fetchImpl: async () => ({ ok: false, status: 429 }),
    }),
    /INDODAX_HTTP_ERROR:429/
  );
});

test("connector metadata explicitly marks this adapter read-only and unauthenticated", () => {
  assert.equal(INDODAX_PUBLIC_MARKET_DATA.authentication, "NONE");
  assert.equal(INDODAX_PUBLIC_MARKET_DATA.access, "READ_ONLY");
});
