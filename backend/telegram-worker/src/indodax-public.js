const BASE_URL = "https://api.indodax.com";
const DEFAULT_MAX_AGE_MS = 90_000;

function finitePositive(value, field) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) {
    throw new Error(`INDODAX_INVALID_FIELD:${field}`);
  }
  return number;
}

function validateSymbol(symbol) {
  if (typeof symbol !== "string" || !/^[A-Z0-9]{5,20}$/.test(symbol)) {
    throw new Error("INDODAX_INVALID_SYMBOL");
  }
  return symbol;
}

function unwrapTicker(payload, symbol) {
  const candidate = Array.isArray(payload) ? payload.find(item => item?.symbol === symbol) : payload;
  if (!candidate || candidate.symbol !== symbol) {
    throw new Error("INDODAX_SYMBOL_MISMATCH");
  }
  return candidate;
}

/**
 * Convert INDODAX TAPI v2 24hr ticker data into a source-preserving,
 * validated observation. Numeric fields remain numbers; source and ingestion
 * timestamps are both retained. This function never authorizes an order.
 */
export function normalizeIndodax24hTicker(payload, {
  symbol,
  receivedAt = Date.now(),
  maxAgeMs = DEFAULT_MAX_AGE_MS,
} = {}) {
  const requestedSymbol = validateSymbol(symbol);
  const ticker = unwrapTicker(payload, requestedSymbol);
  const sourceTimestamp = Number(ticker.closeTime);
  if (!Number.isFinite(sourceTimestamp) || sourceTimestamp <= 0) {
    throw new Error("INDODAX_INVALID_SOURCE_TIMESTAMP");
  }

  const ageMs = receivedAt - sourceTimestamp;
  if (ageMs < -5_000) throw new Error("INDODAX_SOURCE_TIMESTAMP_IN_FUTURE");
  if (ageMs > maxAgeMs) throw new Error("INDODAX_STALE_DATA");

  const baseVolume = Number(ticker.volume);
  const quoteVolume = Number(ticker.quoteVolume);
  const changePercent = Number(ticker.priceChangePercent);
  const priceChange = Number(ticker.priceChange);
  if (![baseVolume, quoteVolume, changePercent, priceChange].every(Number.isFinite) ||
      baseVolume < 0 || quoteVolume < 0) {
    throw new Error("INDODAX_INVALID_VOLUME_OR_CHANGE");
  }

  return {
    source: "INDODAX",
    endpoint: "/api/v2/ticker/24hr",
    symbol: requestedSymbol,
    quoteAsset: requestedSymbol.endsWith("IDR") ? "IDR" :
      requestedSymbol.endsWith("USDT") ? "USDT" : "UNKNOWN",
    lastPrice: finitePositive(ticker.lastPrice, "lastPrice"),
    bidPrice: finitePositive(ticker.bidPrice, "bidPrice"),
    askPrice: finitePositive(ticker.askPrice, "askPrice"),
    highPrice: finitePositive(ticker.highPrice, "highPrice"),
    lowPrice: finitePositive(ticker.lowPrice, "lowPrice"),
    baseVolume,
    quoteVolume,
    priceChange,
    priceChangePercent: changePercent,
    sourceTimestamp,
    receivedAt,
    ageMs: Math.max(0, ageMs),
    freshness: "FRESH",
  };
}

export async function fetchIndodax24hTicker(symbol, {
  fetchImpl = fetch,
  now = () => Date.now(),
  timeoutMs = 8_000,
  maxAgeMs = DEFAULT_MAX_AGE_MS,
} = {}) {
  const requestedSymbol = validateSymbol(symbol);
  const url = new URL("/api/v2/ticker/24hr", BASE_URL);
  url.searchParams.set("symbol", requestedSymbol);

  const response = await fetchImpl(url.toString(), {
    method: "GET",
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(`INDODAX_HTTP_ERROR:${response.status}`);
  }

  const payload = await response.json();
  return normalizeIndodax24hTicker(payload, {
    symbol: requestedSymbol,
    receivedAt: now(),
    maxAgeMs,
  });
}

export const INDODAX_PUBLIC_MARKET_DATA = Object.freeze({
  source: "INDODAX",
  baseUrl: BASE_URL,
  authentication: "NONE",
  access: "READ_ONLY",
  endpoints: Object.freeze({
    ticker24h: "/api/v2/ticker/24hr",
  }),
});
