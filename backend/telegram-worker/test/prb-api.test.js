import test from "node:test";
import assert from "node:assert/strict";
import { handlePrbApi } from "../src/prb-api.js";

test("PRB API refuses requests until an API key is configured", async () => {
  const response = await handlePrbApi(new Request("https://example.workers.dev/api/prb/bootstrap"), {});
  assert.equal(response.status, 503);
});

test("PRB API rejects requests without the bearer key", async () => {
  const response = await handlePrbApi(new Request("https://example.workers.dev/api/prb/bootstrap"), { PRB_ADMIN_API_KEY: "test-secret" });
  assert.equal(response.status, 401);
});

test("PRB API rejects unsupported endpoints after authentication", async () => {
  const response = await handlePrbApi(new Request("https://example.workers.dev/api/prb/nope", {
    headers: { Authorization: "Bearer test-secret" }
  }), { PRB_ADMIN_API_KEY: "test-secret" });
  assert.equal(response.status, 404);
});

test("PRB API validates allowed origins for preflight", async () => {
  const response = await handlePrbApi(new Request("https://example.workers.dev/api/prb/bootstrap", {
    method: "OPTIONS", headers: { Origin: "https://admin.example.com" }
  }), { PRB_ADMIN_ALLOWED_ORIGINS: "https://admin.example.com" });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://admin.example.com");
});

test("PRB API includes CORS headers on authentication errors", async () => {
  const response = await handlePrbApi(new Request("https://example.workers.dev/api/prb/bootstrap", {
    headers: { Origin: "https://admin.example.com" }
  }), { PRB_ADMIN_API_KEY: "test-secret", PRB_ADMIN_ALLOWED_ORIGINS: "https://admin.example.com" });
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://admin.example.com");
});

test("PRB API rejects invalid calendar dates", async () => {
  const response = await handlePrbApi(new Request("https://example.workers.dev/api/prb/income", {
    method: "POST",
    headers: { Authorization: "Bearer test-secret", "Content-Type": "application/json" },
    body: JSON.stringify({
      id: "income-1", date: "2026-99-99", branch: 0, barber: "Rudi",
      qty: { adult: 1, child: 0, bald: 0, color: 0 },
      prices: { adult: 25000, child: 20000, bald: 30000, color: 55000 },
      total: 25000, cash: 25000, qris: 0
    })
  }), { PRB_ADMIN_API_KEY: "test-secret", DB: {} });
  assert.equal(response.status, 400);
});

test("PRB API restricts settings keys to supported values", async () => {
  const response = await handlePrbApi(new Request("https://example.workers.dev/api/prb/settings", {
    method: "POST",
    headers: { Authorization: "Bearer test-secret", "Content-Type": "application/json" },
    body: JSON.stringify({ key: "arbitrary_sql_config", value: { enabled: true } })
  }), { PRB_ADMIN_API_KEY: "test-secret", DB: {} });
  assert.equal(response.status, 400);
});
