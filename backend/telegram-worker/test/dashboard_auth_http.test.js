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
  const checkString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => key + "=" + value)
    .join("\n");
  const secretKey = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode("WebAppData"),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const secret = await crypto.subtle.sign("HMAC", secretKey, new TextEncoder().encode(TOKEN));
  const signingKey = await crypto.subtle.importKey(
    "raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const digest = await crypto.subtle.sign(
    "HMAC", signingKey, new TextEncoder().encode(checkString)
  );
  params.set("hash", [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join(""));
  return params.toString();
}

function env() {
  return { BOT_TOKEN: TOKEN, OWNER_USER_ID: OWNER_ID, OWNER_CHAT_ID: "12345", DB: {} };
}

function request(initData, origin = ORIGIN, method = "GET") {
  const headers = {};
  if (origin !== null) headers.Origin = origin;
  if (initData) headers["X-Telegram-Init-Data"] = initData;
  return new Request("https://worker.example/api/session", { method, headers });
}

test("dashboard HTTP route accepts a signed, fresh Owner session from the exact origin", async () => {
  const initData = await signedInitData();
  const response = await worker.fetch(request(initData), env());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), ORIGIN);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.owner.id, OWNER_ID);
});

test("dashboard HTTP route rejects an untrusted Origin before processing session data", async () => {
  const response = await worker.fetch(request("not-a-valid-session", "https://attacker.example"), env());
  assert.equal(response.status, 403);
  assert.equal(await response.text(), "Forbidden origin");
});

test("dashboard HTTP route rejects missing and non-Owner Telegram sessions", async () => {
  const missing = await worker.fetch(request(""), env());
  assert.equal(missing.status, 401);
  assert.equal((await missing.json()).reason, "missing_configuration");

  const otherUser = await worker.fetch(request(await signedInitData("111111")), env());
  assert.equal(otherUser.status, 401);
  assert.equal((await otherUser.json()).reason, "not_owner");
});

test("dashboard preflight exposes only the exact allowed origin and documented headers", async () => {
  const response = await worker.fetch(
    new Request("https://worker.example/api/session", {
      method: "OPTIONS",
      headers: { Origin: ORIGIN }
    }),
    env()
  );
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), ORIGIN);
  assert.match(response.headers.get("access-control-allow-headers"), /x-telegram-init-data/);
});
