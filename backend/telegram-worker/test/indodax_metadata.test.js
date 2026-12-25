import test from "node:test";
import assert from "node:assert/strict";
import {
  attachIndodaxPriceIncrements,
  fetchIndodaxPairMetadata,
  normalizeIndodaxPairs,
  normalizeIndodaxPriceIncrements,
  INDODAX_PAIR_METADATA,
} from "../src/indodax-metadata.js";

const NOW = 1_800_000_000_000;
const pairFixture = (overrides = {}) => ({
  id: "btcidr",
  symbol: "BTCIDR",
  base_currency: "idr",
  traded_currency: "btc",
  traded_currency_unit: "BTC",
  description: "BTC/IDR",
  ticker_id: "btc_idr",
  volume_precision: 0,
  price_precision: 1000,
  price_round: 8,
  pricescale: 1000,
  quantity_increment: "0.00000001",
  trade_min_base_currency: 50000,
  trade_min_traded_currency: 0.0001,
  trade_fee_percent_maker: 0.1,
  trade_fee_percent_taker: 0.2,
  is_maintenance: 0,
  is_market_suspended: 0,
  ...overrides,
});

test("normalizes pair identity, assets, precision, and minimum trade constraints", () => {
  const result = normalizeIndodaxPairs([pairFixture()], { receivedAt: NOW });
  const pair = result.pairs[0];
  assert.equal(pair.symbol, "BTCIDR");
  assert.equal(pair.pairId, "btcidr");
  assert.equal(pair.tickerId, "btc_idr");
  assert.equal(pair.baseAsset, "BTC");
  assert.equal(pair.quoteAsset, "IDR");
  assert.equal(pair.minimumQuoteAmount, 50000);
  assert.equal(pair.quantityIncrement, 0.00000001);
  assert.equal(pair.timestampQuality, "INGESTION_ONLY");
});

test("rejects malformed pair metadata, duplicate identities, and mismatched symbols", () => {
  assert.throws(() => normalizeIndodaxPairs([]), /INDODAX_INVALID_PAIRS/);
  assert.throws(() => normalizeIndodaxPairs([pairFixture({ symbol: "BTC/IDR" })]), /INDODAX_INVALID_PAIR_IDENTITY/);
  assert.throws(() => normalizeIndodaxPairs([pairFixture({ symbol: "ETHIDR" })]), /INDODAX_PAIR_SYMBOL_MISMATCH/);
  assert.throws(() => normalizeIndodaxPairs([pairFixture(), pairFixture()]), /INDODAX_DUPLICATE_PAIR/);
  assert.throws(() => normalizeIndodaxPairs([pairFixture({ price_precision: "-1" })]), /INDODAX_INVALID_FIELD:price_precision/);
});

test("normalizes price increments and rejects invalid values", () => {
  const result = normalizeIndodaxPriceIncrements({ increments: { btc_idr: "1000", eth_idr: "100" } }, { receivedAt: NOW });
  assert.equal(result.increments.btc_idr, 1000);
  assert.throws(() => normalizeIndodaxPriceIncrements({ increments: { btc_idr: "0" } }), /INDODAX_INVALID_INCREMENT/);
  assert.throws(() => normalizeIndodaxPriceIncrements({ increments: {} }), /INDODAX_EMPTY_PRICE_INCREMENTS/);
});

test("joins increments by exact exchange ticker id and preserves missing values", () => {
  const pairs = normalizeIndodaxPairs([pairFixture()], { receivedAt: NOW });
  const increments = normalizeIndodaxPriceIncrements({ increments: { btc_idr: "1000" } }, { receivedAt: NOW + 1 });
  const joined = attachIndodaxPriceIncrements(pairs, increments);
  assert.equal(joined.pairs[0].priceIncrement, 1000);
  assert.equal(joined.pairs[0].priceIncrementAvailable, true);
  const missing = attachIndodaxPriceIncrements(pairs, normalizeIndodaxPriceIncrements({ increments: { eth_idr: "100" } }, { receivedAt: NOW + 1 }));
  assert.equal(missing.pairs[0].priceIncrement, null);
  assert.equal(missing.pairs[0].priceIncrementAvailable, false);
});

test("fetches pair and increment metadata using legacy public REST GET endpoints only", async () => {
  const urls = [];
  const fetchImpl = async (url, init) => {
    urls.push(url);
    assert.equal(init.method, "GET");
    if (url.endsWith("/api/pairs")) return { ok: true, json: async () => [pairFixture()] };
    if (url.endsWith("/api/price_increments")) return { ok: true, json: async () => ({ increments: { btc_idr: "1000" } }) };
    throw new Error("Unexpected URL");
  };
  const result = await fetchIndodaxPairMetadata({ fetchImpl, now: () => NOW });
  assert.equal(result.pairs[0].priceIncrement, 1000);
  assert.deepEqual(urls.sort(), ["https://indodax.com/api/pairs", "https://indodax.com/api/price_increments"]);
});

test("surfaces endpoint errors and labels connector read-only", async () => {
  await assert.rejects(fetchIndodaxPairMetadata({ fetchImpl: async () => ({ ok: false, status: 429 }) }), /INDODAX_HTTP_ERROR:429/);
  assert.equal(INDODAX_PAIR_METADATA.authentication, "NONE");
  assert.equal(INDODAX_PAIR_METADATA.access, "READ_ONLY");
});
