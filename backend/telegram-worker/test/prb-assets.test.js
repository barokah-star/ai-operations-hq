import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

test("GET /admin redirects to the Admin directory", async () => {
  const response = await worker.fetch(new Request("https://example.workers.dev/admin"), {});
  assert.equal(response.status, 308);
  assert.equal(response.headers.get("location"), "https://example.workers.dev/admin/");
});

test("Admin assets are served from the same Worker origin", async () => {
  const seen = [];
  const env = { ASSETS: { fetch: async request => {
    seen.push(new URL(request.url).pathname);
    return new Response("asset");
  } } };
  const response = await worker.fetch(new Request("https://example.workers.dev/admin/"), env);
  assert.equal(response.status, 200);
  assert.equal(seen[0], "/");
  const script = await worker.fetch(new Request("https://example.workers.dev/admin/app.js"), env);
  assert.equal(script.status, 200);
  assert.equal(seen[1], "/app.js");
});

test("root health endpoint remains available", async () => {
  const response = await worker.fetch(new Request("https://example.workers.dev/"), {});
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.service, "AI Operations HQ Telegram Gateway");
});
