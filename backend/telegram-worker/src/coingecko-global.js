const BASE_URL = "https://api.coingecko.com/api/v3";

function positive(value, field) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw new Error("COINGECKO_INVALID_FIELD:" + field);
  return number;
}

export function normalizeCoinGeckoGlobal(payload, { receivedAt = Date.now() } = {}) {
  const data = payload?.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("COINGECKO_INVALID_GLOBAL");
  const marketCapUsd = positive(data.total_market_cap?.usd, "total_market_cap.usd");
  const volume24hUsd = positive(data.total_volume?.usd, "total_volume.usd");
  const btcDominance = positive(data.market_cap_percentage?.btc, "market_cap_percentage.btc");
  const ethDominance = positive(data.market_cap_percentage?.eth, "market_cap_percentage.eth");
  const updatedAt = Number(data.updated_at);
  if (!Number.isFinite(updatedAt) || updatedAt <= 0) throw new Error("COINGECKO_INVALID_SOURCE_TIMESTAMP");
  const sourceTimestamp = updatedAt * 1000;
  const ageMs = receivedAt - sourceTimestamp;
  if (ageMs < -300_000) throw new Error("COINGECKO_SOURCE_TIMESTAMP_IN_FUTURE");
  const fear = data.fear_and_greed_index;
  return {
    source: "COINGECKO",
    endpoint: "/global",
    quoteCurrency: "USD",
    totalMarketCapUsd: marketCapUsd,
    totalVolume24hUsd: volume24hUsd,
    btcDominancePercent: btcDominance,
    ethDominancePercent: ethDominance,
    marketCapChange24hPercent: data.market_cap_change_percentage_24h_usd == null ? null : Number(data.market_cap_change_percentage_24h_usd),
    volumeChange24hPercent: data.volume_change_percentage_24h_usd == null ? null : Number(data.volume_change_percentage_24h_usd),
    fearAndGreed: fear && Number.isFinite(Number(fear.value)) ? {
      value: Number(fear.value),
      sentiment: typeof fear.sentiment === "string" ? fear.sentiment : null,
    } : null,
    sourceTimestamp,
    receivedAt,
    ageMs: Math.max(0, ageMs),
    freshness: ageMs > 300_000 ? "STALE" : "FRESH",
  };
}

export async function fetchCoinGeckoGlobal({ apiKey, fetchImpl = fetch, now = Date.now, timeoutMs = 8000 } = {}) {
  if (typeof apiKey !== "string" || !apiKey.trim()) throw new Error("COINGECKO_API_KEY_NOT_CONFIGURED");
  const response = await fetchImpl(new URL("global", BASE_URL + "/").toString(), {
    method: "GET",
    headers: { accept: "application/json", "x-cg-demo-api-key": apiKey.trim() },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error("COINGECKO_HTTP_ERROR:" + response.status);
  return normalizeCoinGeckoGlobal(await response.json(), { receivedAt: now() });
}

export const COINGECKO_GLOBAL_SOURCE = Object.freeze({
  source: "COINGECKO",
  endpoint: "/global",
  baseUrl: BASE_URL,
  authentication: "SERVER_SIDE_DEMO_API_KEY",
  access: "READ_ONLY",
  quoteCurrency: "USD",
});
