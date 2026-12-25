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

import {
  fetchIndodaxDepth,
  fetchIndodaxTrades,
  normalizeIndodaxDepth,
  normalizeIndodaxTrades,
} from "../src/indodax-public.js";

test("normalizes order book, computes spread, and marks timestamp as ingestion-only", () => {
  const result = normalizeIndodaxDepth({
    bids: [["99", "2"], ["98", "3"]],
    asks: [["101", "4"], ["102", "5"]],
  }, { symbol: "BTCIDR", receivedAt: NOW });
  assert.equal(result.bestBid.price, 99);
  assert.equal(result.bestAsk.price, 101);
  assert.equal(result.spread, 2);
  assert.equal(result.spreadPercent, 2 / 101 * 100);
  assert.equal(result.sourceTimestamp, null);
  assert.equal(result.timestampQuality, "INGESTION_ONLY");
});

test("rejects malformed, unsorted, or crossed order books", () => {
  assert.throws(() => normalizeIndodaxDepth({ bids: [], asks: [] }, { symbol: "BTCIDR" }), /INDODAX_EMPTY_ORDER_BOOK/);
  assert.throws(() => normalizeIndodaxDepth({ bids: [["98", "1"], ["99", "1"]], asks: [["101", "1"]] }, { symbol: "BTCIDR" }), /INDODAX_UNSORTED_BIDS/);
  assert.throws(() => normalizeIndodaxDepth({ bids: [["102", "1"]], asks: [["101", "1"]] }, { symbol: "BTCIDR" }), /INDODAX_CROSSED_ORDER_BOOK/);
});

test("normalizes recent trades with source timestamps and rejects stale trades", () => {
  const rows = [
    { id: 2, price: "101", qty: "0.2", quoteQty: "20.2", time: NOW - 1000, isBestMatch: true },
    { id: 1, price: "100", qty: "0.1", quoteQty: "10", time: NOW - 2000, isBestMatch: false },
  ];
  const result = normalizeIndodaxTrades(rows, { symbol: "BTCIDR", receivedAt: NOW });
  assert.equal(result.trades.length, 2);
  assert.equal(result.trades[0].id, "2");
  assert.equal(result.trades[0].price, 101);
  assert.equal(result.freshness, "FRESH");
  assert.throws(() => normalizeIndodaxTrades([
    { ...rows[0], time: NOW - 120_000 },
  ], { symbol: "BTCIDR", receivedAt: NOW, maxAgeMs: 90_000 }), /INDODAX_STALE_DATA/);
});

test("rejects trades returned out of newest-first order", () => {
  assert.throws(() => normalizeIndodaxTrades([
    { id: 1, price: "100", qty: "1", quoteQty: "100", time: NOW - 1000, isBestMatch: true },
    { id: 2, price: "101", qty: "1", quoteQty: "101", time: NOW - 2000, isBestMatch: true },
    { id: 3, price: "99", qty: "1", quoteQty: "99", time: NOW - 3000, isBestMatch: true },
  ], { symbol: "BTCIDR", receivedAt: NOW }), /INDODAX_TRADES_NOT_NEWEST_FIRST/);
});

test("fetches depth and trades through public GET endpoints with bounded limits", async () => {
  const urls = [];
  const fetchImpl = async (url, init) => {
    urls.push(url);
    assert.equal(init.method, "GET");
    if (url.includes("/depth")) return { ok: true, json: async () => ({ bids: [["99", "1"]], asks: [["101", "1"]] }) };
    return { ok: true, json: async () => [{ id: 1, price: "100", qty: "1", quoteQty: "100", time: NOW - 1000, isBestMatch: true }] };
  };
  const depth = await fetchIndodaxDepth("BTCIDR", { fetchImpl, now: () => NOW, limit: 25 });
  const trades = await fetchIndodaxTrades("BTCIDR", { fetchImpl, now: () => NOW, limit: 25 });
  assert.equal(depth.symbol, "BTCIDR");
  assert.equal(trades.trades.length, 1);
  assert.match(urls[0], /\/api\/v2\/depth\?symbol=BTCIDR&limit=25$/);
  assert.match(urls[1], /\/api\/v2\/trades\?symbol=BTCIDR&limit=25$/);
  await assert.rejects(fetchIndodaxDepth("BTCIDR", { fetchImpl, limit: 5001 }), /INDODAX_INVALID_LIMIT/);
  await assert.rejects(fetchIndodaxTrades("BTCIDR", { fetchImpl, limit: 501 }), /INDODAX_INVALID_LIMIT/);
});
