import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const TOKEN = "123456:test-dashboard-auth-token";
const OWNER_ID = "987654321";
const ORIGIN = "https://barokah-star.github.io";

async function signedInitData(userId = OWNER_ID, authDate = Math.floor(Date.now() / 1000)) {
  const params = new URLSearchParams({
    auth_date: String(authDate),
    user: JSON.stringify({ id: Number(userId), first_name: "Owner" })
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

function makeRequest(initData, origin = ORIGIN) {
  return new Request("https://worker.example/api/trading/status", {
    headers: { Origin: origin, "X-Telegram-Init-Data": initData }
  });
}

test("Trading AI status is Owner-authenticated and reports research-only defaults", async () => {
  const initData = await signedInitData();
  const env = {
    BOT_TOKEN: TOKEN, OWNER_USER_ID: OWNER_ID, OWNER_CHAT_ID: "12345",
    DB: { prepare(sql) {
      assert.match(sql, /trading_workspace_state/);
      return { first: async () => ({
        id: "TRADING_AI", mode: "RESEARCH", connector_id: "INDODAX",
        connector_status: "NOT_CONFIGURED", live_enabled: 0, updated_at: "2026-12-25T00:00:00Z"
      }) };
    }}
  };
  const response = await worker.fetch(makeRequest(initData), env);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.workspace, "TRADING_AI");
  assert.equal(body.mode, "RESEARCH");
  assert.equal(body.connector.status, "NOT_CONFIGURED");
  assert.equal(body.live.enabled, false);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("Trading AI status rejects non-owner and untrusted origin", async () => {
  const env = { BOT_TOKEN: TOKEN, OWNER_USER_ID: OWNER_ID, OWNER_CHAT_ID: "12345", DB: {} };
  assert.equal((await worker.fetch(makeRequest(await signedInitData("111111")), env)).status, 401);
  assert.equal((await worker.fetch(makeRequest(await signedInitData(), "https://attacker.example"), env)).status, 403);
});
