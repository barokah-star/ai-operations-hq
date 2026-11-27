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
