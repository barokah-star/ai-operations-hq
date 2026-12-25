const BASE_URL = "https://indodax.com";
const SYMBOL_RE = /^[A-Z0-9]{5,20}$/;

function finiteOptional(value, field) {
  if (value === undefined || value === null || value === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw new Error("INDODAX_INVALID_FIELD:" + field);
  return number;
}

function textRequired(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new Error("INDODAX_INVALID_FIELD:" + field);
  return value.trim();
}

export function normalizeIndodaxPairs(payload, { receivedAt = Date.now() } = {}) {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error("INDODAX_INVALID_PAIRS");
  const seen = new Set();
  const pairs = payload.map((row, index) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error("INDODAX_INVALID_PAIR:" + index);
    const pairId = textRequired(row.id, "pairs[" + index + "].id").toLowerCase();
    const symbol = textRequired(row.symbol, "pairs[" + index + "].symbol").toUpperCase();
    const tickerId = textRequired(row.ticker_id, "pairs[" + index + "].ticker_id").toLowerCase();
    if (!/^[a-z0-9_]{3,32}$/.test(pairId) || !/^[a-z0-9_]{3,32}$/.test(tickerId) || !SYMBOL_RE.test(symbol)) {
      throw new Error("INDODAX_INVALID_PAIR_IDENTITY:" + index);
    }
    if (seen.has(symbol) || seen.has(pairId)) throw new Error("INDODAX_DUPLICATE_PAIR:" + symbol);
    seen.add(symbol);
    seen.add(pairId);
    const baseAsset = textRequired(row.traded_currency, "pairs[" + index + "].traded_currency").toUpperCase();
    const quoteAsset = textRequired(row.base_currency, "pairs[" + index + "].base_currency").toUpperCase();
    if (symbol !== baseAsset + quoteAsset) throw new Error("INDODAX_PAIR_SYMBOL_MISMATCH:" + symbol);
    return {
      source: "INDODAX",
      endpoint: "/api/pairs",
      pairId,
      tickerId,
      symbol,
      baseAsset,
      quoteAsset,
      description: typeof row.description === "string" ? row.description : null,
      tradedCurrencyUnit: typeof row.traded_currency_unit === "string" ? row.traded_currency_unit : null,
      volumePrecision: finiteOptional(row.volume_precision, "volume_precision"),
      pricePrecision: finiteOptional(row.price_precision, "price_precision"),
      priceRound: finiteOptional(row.price_round, "price_round"),
      priceScale: finiteOptional(row.pricescale, "pricescale"),
      quantityIncrement: finiteOptional(row.quantity_increment, "quantity_increment"),
      minimumQuoteAmount: finiteOptional(row.trade_min_base_currency, "trade_min_base_currency"),
      minimumBaseAmount: finiteOptional(row.trade_min_traded_currency, "trade_min_traded_currency"),
      makerFeePercent: finiteOptional(row.trade_fee_percent_maker, "trade_fee_percent_maker"),
      takerFeePercent: finiteOptional(row.trade_fee_percent_taker, "trade_fee_percent_taker"),
      isMaintenance: row.is_maintenance === undefined ? null : Boolean(Number(row.is_maintenance)),
      isMarketSuspended: row.is_market_suspended === undefined ? null : Boolean(Number(row.is_market_suspended)),
      receivedAt,
      timestampQuality: "INGESTION_ONLY",
    };
  });
  return { source: "INDODAX", endpoint: "/api/pairs", pairs, receivedAt, timestampQuality: "INGESTION_ONLY" };
}

export function normalizeIndodaxPriceIncrements(payload, { receivedAt = Date.now() } = {}) {
  const increments = payload?.increments;
  if (!increments || typeof increments !== "object" || Array.isArray(increments)) {
    throw new Error("INDODAX_INVALID_PRICE_INCREMENTS");
  }
  const normalized = {};
  for (const [pairId, rawValue] of Object.entries(increments)) {
    const key = pairId.toLowerCase();
    if (!/^[a-z0-9_]{3,32}$/.test(key)) throw new Error("INDODAX_INVALID_INCREMENT_PAIR:" + pairId);
    const value = Number(rawValue);
    if (!Number.isFinite(value) || value <= 0) throw new Error("INDODAX_INVALID_INCREMENT:" + pairId);
    normalized[key] = value;
  }
  if (!Object.keys(normalized).length) throw new Error("INDODAX_EMPTY_PRICE_INCREMENTS");
  return { source: "INDODAX", endpoint: "/api/price_increments", increments: normalized, receivedAt, timestampQuality: "INGESTION_ONLY" };
}

export function attachIndodaxPriceIncrements(pairSnapshot, incrementSnapshot) {
  if (!pairSnapshot?.pairs || !incrementSnapshot?.increments) throw new Error("INDODAX_INVALID_METADATA_SNAPSHOT");
  return {
    ...pairSnapshot,
    endpoint: "/api/pairs + /api/price_increments",
    pairs: pairSnapshot.pairs.map(pair => ({
      ...pair,
      priceIncrement: incrementSnapshot.increments[pair.tickerId] ?? null,
      priceIncrementAvailable: Object.hasOwn(incrementSnapshot.increments, pair.tickerId),
      incrementReceivedAt: incrementSnapshot.receivedAt,
    })),
  };
}

async function publicJson(path, { fetchImpl = fetch, timeoutMs = 8000 } = {}) {
  const response = await fetchImpl(new URL(path, BASE_URL).toString(), {
    method: "GET",
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error("INDODAX_HTTP_ERROR:" + response.status);
  return response.json();
}

export async function fetchIndodaxPairMetadata(options = {}) {
  const receivedAt = (options.now ?? Date.now)();
  const [rawPairs, rawIncrements] = await Promise.all([
    publicJson("/api/pairs", options),
    publicJson("/api/price_increments", options),
  ]);
  const pairs = normalizeIndodaxPairs(rawPairs, { receivedAt });
  const increments = normalizeIndodaxPriceIncrements(rawIncrements, { receivedAt: (options.now ?? Date.now)() });
  return attachIndodaxPriceIncrements(pairs, increments);
}

export const INDODAX_PAIR_METADATA = Object.freeze({
  source: "INDODAX",
  baseUrl: BASE_URL,
  authentication: "NONE",
  access: "READ_ONLY",
  endpoints: Object.freeze({ pairs: "/api/pairs", priceIncrements: "/api/price_increments" }),
});
