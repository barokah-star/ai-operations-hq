import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const TOKEN = "123456:test-dashboard-auth-token";
const OWNER_ID = "987654321";
const ORIGIN = "https://barokah-star.github.io";

async function signedInitData() {
  const params = new URLSearchParams({
    auth_date: String(Math.floor(Date.now() / 1000)),
    user: JSON.stringify({ id: Number(OWNER_ID), first_name: "Owner" })
  });
  const checkString = [...params.entries()].sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => key + "=" + value).join("\n");
  const secretKey = await crypto.subtle.importKey("raw", new TextEncoder().encode("WebAppData"),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const secret = await crypto.subtle.sign("HMAC", secretKey, new TextEncoder().encode(TOKEN));
  const signingKey = await crypto.subtle.importKey("raw", secret,
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", signingKey, new TextEncoder().encode(checkString));
  params.set("hash", [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join(""));
  return params.toString();
}

function marketFetch(now) {
  return async input => {
    const url = new URL(input);
    if (url.pathname.endsWith("/ticker/24hr")) return Response.json({
      symbol: "BTCIDR", closeTime: now, lastPrice: "1500000000", bidPrice: "1499000000",
      askPrice: "1501000000", highPrice: "1510000000", lowPrice: "1480000000",
      volume: "12.5", quoteVolume: "18750000000", priceChange: "10000000", priceChangePercent: "0.67"
    });
    if (url.pathname.endsWith("/depth")) return Response.json({
      bids: [["1499000000", "0.5"], ["1498000000", "1"]],
      asks: [["1501000000", "0.4"], ["1502000000", "0.8"]]
    });
    if (url.pathname.endsWith("/trades")) return Response.json([{
      id: 1001, price: "1500000000", qty: "0.01", quoteQty: "15000000",
      time: now, isBestMatch: true
    }]);
    throw new Error("Unexpected INDODAX path");
  };
}

function request(initData, path = "/api/trading/market?symbol=BTCIDR", origin = ORIGIN) {
  return new Request("https://worker.example" + path, {
    headers: { Origin: origin, "X-Telegram-Init-Data": initData }
  });
}

test("Trading market endpoint returns authenticated live INDODAX public data", async () => {
  const now = Date.now();
  const initData = await signedInitData();
  const response = await worker.fetch(request(initData), {
    BOT_TOKEN: TOKEN, OWNER_USER_ID: OWNER_ID, OWNER_CHAT_ID: "12345", DB: {},
    INDODAX_FETCH: marketFetch(now)
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.source, "INDODAX");
  assert.equal(body.symbol, "BTCIDR");
  assert.equal(body.ticker.lastPrice, 1500000000);
  assert.equal(body.order_book.spread, 2000000);
  assert.equal(body.recent_trades.trades[0].id, "1001");
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("Trading market endpoint rejects unsupported symbols and unauthenticated requests", async () => {
  const now = Date.now();
  const initData = await signedInitData();
  const env = { BOT_TOKEN: TOKEN, OWNER_USER_ID: OWNER_ID, OWNER_CHAT_ID: "12345", DB: {}, INDODAX_FETCH: marketFetch(now) };
  assert.equal((await worker.fetch(request(initData, "/api/trading/market?symbol=ETHIDR"), env)).status, 400);
  assert.equal((await worker.fetch(request("", "/api/trading/market?symbol=BTCIDR"), env)).status, 401);
});

test("Trading market endpoint fails closed when INDODAX data is invalid", async () => {
  const initData = await signedInitData();
  const response = await worker.fetch(request(initData), {
    BOT_TOKEN: TOKEN, OWNER_USER_ID: OWNER_ID, OWNER_CHAT_ID: "12345", DB: {},
    INDODAX_FETCH: async () => Response.json({})
  });
  assert.equal(response.status, 502);
  assert.equal((await response.json()).error, "market_data_unavailable");
});
