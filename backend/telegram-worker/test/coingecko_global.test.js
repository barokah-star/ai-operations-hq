import test from "node:test";
import assert from "node:assert/strict";
import { fetchCoinGeckoGlobal, normalizeCoinGeckoGlobal, COINGECKO_GLOBAL_SOURCE } from "../src/coingecko-global.js";

const NOW = 1_800_000_000_000;
const fixture = (overrides = {}) => ({ data: {
  total_market_cap: { usd: 2_500_000_000_000 },
  total_volume: { usd: 85_000_000_000 },
  market_cap_percentage: { btc: 55.2, eth: 12.1 },
  market_cap_change_percentage_24h_usd: -1.2,
  volume_change_percentage_24h_usd: 4.5,
  updated_at: Math.floor((NOW - 60_000) / 1000),
  fear_and_greed_index: { value: 42, sentiment: "fear" },
  ...overrides,
} });

test("normalizes global market cap, volume, dominance and source timestamp", () => {
  const result = normalizeCoinGeckoGlobal(fixture(), { receivedAt: NOW });
  assert.equal(result.totalMarketCapUsd, 2_500_000_000_000);
  assert.equal(result.totalVolume24hUsd, 85_000_000_000);
  assert.equal(result.btcDominancePercent, 55.2);
  assert.equal(result.ethDominancePercent, 12.1);
  assert.equal(result.sourceTimestamp, NOW - 60_000);
  assert.equal(result.fearAndGreed.value, 42);
  assert.equal(result.freshness, "FRESH");
});

test("rejects missing, malformed and future-dated global data", () => {
  assert.throws(() => normalizeCoinGeckoGlobal({}), /COINGECKO_INVALID_GLOBAL/);
  assert.throws(() => normalizeCoinGeckoGlobal(fixture({ total_market_cap: {} }), { receivedAt: NOW }), /COINGECKO_INVALID_FIELD:total_market_cap.usd/);
  assert.throws(() => normalizeCoinGeckoGlobal(fixture({ updated_at: Math.floor((NOW + 600_000) / 1000) }), { receivedAt: NOW }), /COINGECKO_SOURCE_TIMESTAMP_IN_FUTURE/);
});

test("marks old global snapshot stale instead of silently accepting it", () => {
  const result = normalizeCoinGeckoGlobal(fixture({ updated_at: Math.floor((NOW - 600_000) / 1000) }), { receivedAt: NOW });
  assert.equal(result.freshness, "STALE");
});

test("requires a server-side API key and uses the documented Demo header", async () => {
  await assert.rejects(fetchCoinGeckoGlobal({}), /COINGECKO_API_KEY_NOT_CONFIGURED/);
  let request;
  const result = await fetchCoinGeckoGlobal({
    apiKey: "test-secret",
    now: () => NOW,
    fetchImpl: async (url, init) => {
      request = { url, init };
      return { ok: true, json: async () => fixture() };
    },
  });
  assert.equal(request.url, "https://api.coingecko.com/api/v3/global");
  assert.equal(request.init.method, "GET");
  assert.equal(request.init.headers["x-cg-demo-api-key"], "test-secret");
  assert.equal(result.source, "COINGECKO");
});

test("surfaces provider errors and labels source read-only", async () => {
  await assert.rejects(fetchCoinGeckoGlobal({ apiKey: "x", fetchImpl: async () => ({ ok: false, status: 429 }) }), /COINGECKO_HTTP_ERROR:429/);
  assert.equal(COINGECKO_GLOBAL_SOURCE.access, "READ_ONLY");
});
