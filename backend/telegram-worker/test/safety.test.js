import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const repairMigration = await readFile(new URL("../migrations/0007_bounded_repair.sql", import.meta.url), "utf8");
const verificationMigration = await readFile(new URL("../migrations/0008_verification.sql", import.meta.url), "utf8");
const artifactMigration = await readFile(new URL("../migrations/0009_task_artifacts.sql", import.meta.url), "utf8");

test("Owner-facing recovery commands are registered", () => {
  for (const command of ["/diagnose", "/repairplan", "/repairlog", "/verify", "/verifylog"]) {
    assert.ok(source.includes('case "' + command + '"'), "missing command " + command);
  }
});

test("repair attempts are bounded to three", () => {
  assert.match(repairMigration, /attempt_number BETWEEN 1 AND 3/);
  assert.match(source, /if \(attempt > 3\)/);
});

test("repair proposals do not claim that changes were applied", () => {
  assert.match(source, /Status: PROPOSED/);
  assert.match(source, /Belum ada perubahan yang dijalankan/);
});

test("verification cannot auto-certify PASS in the current baseline", () => {
  const start = source.indexOf("async function verifyTask");
  const end = source.indexOf("async function verificationLog", start);
  assert.ok(start >= 0 && end > start, "verification function must exist");
  const fn = source.slice(start, end);
  assert.match(fn, /outcome = "BLOCKED"/);
  assert.match(fn, /outcome = "NEEDS_OWNER_REVIEW"/);
  assert.doesNotMatch(fn, /outcome = "PASS"/);
  assert.match(verificationMigration, /'PASS', 'FAIL', 'BLOCKED', 'NEEDS_OWNER_REVIEW'/);
});

test("paid execution remains guarded by explicit policy and positive budget", () => {
  assert.match(source, /executionMode === "paid" && \(!policy\?\.paid_execution_enabled \|\| Number\(policy\?\.monthly_budget_usd \|\| 0\) <= 0\)/);
});

test("sensitive deployment secrets are not hardcoded in Worker source", () => {
  assert.doesNotMatch(source, /(?:sk-[A-Za-z0-9]{20,}|\d{8,}:AA[A-Za-z0-9_-]{20,})/);
});

test("task artifacts are owner-scoped, bounded, hashed, and remain drafts", () => {
  for (const command of ["/deliver", "/artifacts", "/artifactget"]) {
    assert.ok(source.includes('case "' + command + '"'), "missing command " + command);
  }
  assert.match(source, /content\.length > 7000/);
  assert.match(source, /crypto\.subtle\.digest\("SHA-256"/);
  assert.match(source, /created_by\) VALUES \(\?, \?, \?, \?, \?, 'OWNER'\)/);
  assert.match(artifactMigration, /status TEXT NOT NULL DEFAULT 'DRAFT'/);
  assert.match(artifactMigration, /content_sha256 TEXT NOT NULL/);
});

test("GitHub draft writer is restricted to workspace paths and draft PRs", async () => {
  const module = await import("../src/github-drafts.js");
  assert.equal(typeof module.createGithubDraft, "function");
  assert.equal(typeof module.githubDraftStatus, "function");
  const helper = await readFile(new URL("../src/github-drafts.js", import.meta.url), "utf8");
  assert.match(helper, /workspaces\/prb\//);
  assert.match(helper, /workspaces\/nara\//);
  assert.match(helper, /artifacts\//);
  assert.match(helper, /draft: true/);
  assert.match(helper, /GITHUB_TOKEN/);
  assert.doesNotMatch(helper, /force=true|deleteRef|mergePullRequest/);
});


test("AI Worker orchestration is opt-in and includes Cloudflare Workers AI adapter", async () => {
  const helper = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  const wrangler = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  for (const command of ["/work", "/workprb", "/worknara", "/workstatus"]) assert.ok(helper.includes('case "' + command + '"' ) || helper.includes(command));
  assert.match(helper, /provider === "cloudflare-workers-ai"/);
  assert.match(helper, /env\.AI\.run\(model/);
  assert.match(helper, /AI_EXECUTION_MODE \|\| "disabled"/);
  assert.match(wrangler, /\[ai\][\s\S]*binding = "AI"/);
});

test("agent memory is owner-scoped, workspace-scoped, bounded, and auditable", async () => {
  const memory = await readFile(new URL("../src/agent-memory.js", import.meta.url), "utf8");
  assert.match(memory, /owner_chat_id = \?/);
  assert.match(memory, /status = 'ACTIVE'/);
  assert.match(memory, /value.length > 1500/);
  assert.match(memory, /agent_memory_events/);
  assert.match(memory, /LIMIT 12/);
  assert.match(memory, /function archiveAgentMemory/);
});

test("read-only tool registry enforces task ownership and path allowlists", async () => {
  const tools = await readFile(new URL("../src/tool-registry.js", import.meta.url), "utf8");
  assert.match(tools, /owner_chat_id = \?/);
  assert.ok(tools.includes("workspaces/prb/") && tools.includes("workspaces/nara/"));
  assert.ok(tools.includes("artifacts/"));
  assert.match(tools, /Tool is not in the read-only allowlist/);
  assert.match(tools, /agent_tool_runs/);
  assert.match(tools, /MAX_FILE_CHARS = 8000/);
  assert.match(tools, /MAX_ARTIFACT_CHARS = 3500/);
});

test("task dependencies are owner-scoped and parent approval checks unfinished children", async () => {
  const dependencies = await readFile(new URL("../src/task-dependencies.js", import.meta.url), "utf8");
  const helper = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.match(dependencies, /owner_chat_id = \?/);
  assert.match(dependencies, /task_dependencies/);
  assert.match(helper, /c\.status <> 'COMPLETED'/);
  assert.match(helper, /Persetujuan parent diblokir/);
});

test("QC checks artifact SHA-256 integrity and never claims semantic PASS", async () => {
  const helper = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.match(helper, /crypto\.subtle\.digest\("SHA-256"/);
  assert.match(helper, /integrityFailures/);
  assert.match(helper, /Pemeriksaan semantik belum otomatis tersedia/);
  assert.match(helper, /NEEDS_OWNER_REVIEW/);
});

test("HQ report is scoped to the Telegram owner", async () => {
  const helper = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.match(helper, /async function hqReport/);
  assert.match(helper, /WHERE owner_chat_id = \?/);
  assert.match(helper, /case "\/hqreport"/);
});

test("revision requests are durable, numbered, owner-scoped and resolved after re-execution", async () => {
  const helper = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  const migration = await readFile(new URL("../migrations/0013_task_revision_requests.sql", import.meta.url), "utf8");
  assert.match(migration, /owner_chat_id TEXT NOT NULL/);
  assert.match(migration, /revision_number INTEGER NOT NULL/);
  assert.match(migration, /UNIQUE\(task_id, revision_number\)/);
  assert.match(helper, /INSERT INTO task_revision_requests/);
  assert.match(helper, /UPDATE task_revision_requests SET status = 'RESOLVED'/);
  assert.match(helper, /async function revisionHistory/);
  assert.match(helper, /case "\/revisions"/);
});

test("explicit retries are owner-scoped, audited and capped at three attempts", async () => {
  const helper = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  const migration = await readFile(new URL("../migrations/0014_task_retry_attempts.sql", import.meta.url), "utf8");
  assert.match(migration, /owner_chat_id TEXT NOT NULL/);
  assert.match(migration, /UNIQUE\(task_id, attempt_number\)/);
  assert.match(migration, /'BLOCKED'/);
  assert.match(helper, /async function retryTask/);
  assert.match(helper, /attempt > 3/);
  assert.match(helper, /OWNER_RETRY_REQUESTED/);
  assert.match(helper, /async function retryHistory/);
  assert.match(helper, /case "\/retry"/);
  assert.match(helper, /case "\/retrylog"/);
});


test("provider readiness requires a usable endpoint or native binding and a valid execution mode", () => {
  const start = source.indexOf("function getProviderReadiness");
  const end = source.indexOf("async function workEngineStatus", start);
  assert.ok(start >= 0 && end > start, "provider readiness helper must exist");
  const readiness = source.slice(start, end);
  assert.match(readiness, /env\.AI_API_KEY && env\.AI_MODEL && \(provider === "openai" \|\| env\.AI_API_URL\)/);
  assert.match(readiness, /typeof env\.AI\.run === "function" && env\.AI_MODEL/);
  assert.match(readiness, /mode === "cloudflare_free"/);
  assert.match(readiness, /mode === "free" \|\| mode === "paid"/);
  assert.match(source, /if \(!readiness\.modeAllowed\)/);
  assert.match(source, /Mode gate:/);
});


test("blocked retry does not mistake an earlier failed run for a new attempt", () => {
  const start = source.indexOf("async function retryTask");
  const end = source.indexOf("async function retryHistory", start);
  assert.ok(start >= 0 && end > start, "retry function must exist");
  const fn = source.slice(start, end);
  assert.match(fn, /latest\.id !== prior\?\.id/);
  assert.match(fn, /SET status = 'BLOCKED'/);
  assert.match(fn, /bind\(task\.status, task\.id, String\(chatId\)\)/);
});


test("Owner approval requires a fresh QC review linked to the latest successful run", () => {
  const start = source.indexOf("async function approveTask");
  const end = source.indexOf("\nasync function rejectTask", start);
  assert.ok(start >= 0 && end > start, "approval function must exist");
  const fn = source.slice(start, end);
  assert.match(fn, /SELECT id, status, result FROM task_runs/);
  assert.match(fn, /latestRun\.status !== "SUCCEEDED"/);
  assert.match(fn, /review\.run_id !== latestRun\.id/);
  assert.match(fn, /status = 'WAITING_INPUT' RETURNING id/);
  assert.match(fn, /WHERE id = \? AND owner_chat_id = \?/);
});

test("shared AI engine serves role-based agents through one provider adapter", () => {
  const providerStart = source.indexOf("async function callAIProvider");
  const readinessStart = source.indexOf("function getProviderReadiness");
  const executeStart = source.indexOf("async function executeTask");
  assert.ok(providerStart >= 0 && readinessStart > providerStart && executeStart > readinessStart);
  const provider = source.slice(providerStart, readinessStart);
  const execute = source.slice(executeStart, source.indexOf("\nasync function", executeStart + 20));
  assert.match(provider, /task\.agent_name/);
  assert.match(provider, /task\.role/);
  assert.match(provider, /task\.description/);
  assert.match(provider, /task\.workspace/);
  assert.match(provider, /task\.memory_context/);
  assert.match(execute, /getAgentMemoryContext/);
  assert.match(execute, /callAIProvider\(env, task\)/);
  assert.match(provider, /You have no external tools in this run/);
});

test("disabled AI execution blocks inference before creating a run or calling a provider", () => {
  const start = source.indexOf("async function executeTask");
  const end = source.indexOf("\nasync function", start + 20);
  assert.ok(start >= 0 && end > start);
  const fn = source.slice(start, end);
  assert.match(fn, /if \(!readiness\.configured\)/);
  assert.match(fn, /if \(!readiness\.modeAllowed\)/);
  assert.ok(fn.indexOf("if (!readiness.modeAllowed)") < fn.indexOf("INSERT INTO task_runs"));
  assert.ok(fn.indexOf("if (!readiness.modeAllowed)") < fn.indexOf("callAIProvider(env, task)"));
});

test("provider adapter has no silent paid-provider fallback", () => {
  const start = source.indexOf("async function callAIProvider");
  const end = source.indexOf("\nfunction getProviderReadiness", start);
  const fn = source.slice(start, end);
  assert.match(fn, /const provider = \(env\.AI_PROVIDER \|\| "openai"\)\.toLowerCase\(\)/);
  assert.doesNotMatch(fn, /catch[\s\S]{0,250}(?:openai|paid fallback)/i);
  assert.match(source, /AI_EXECUTION_MODE \|\| "disabled"/);
});

test("planning budget ceiling is not silently treated as provider-side billing cap", async () => {
  const plan = await readFile(new URL("../../../architecture/AI_WORKFORCE_ZERO_COST_ROLLOUT.md", import.meta.url), "utf8");
  assert.match(plan, /IDR 100,000 per month/);
  assert.match(plan, /not a provider-side spending cap/i);
  assert.match(plan, /(?:Current )?paid execution policy: OFF/i);
  assert.match(plan, /NULL\/unpriced usage as zero cost/);
});

test("execution supervisor rechecks agent readiness and atomically claims tasks", () => {
  const start = source.indexOf("async function executeTask");
  const end = source.indexOf("\\nasync function", start + 20);
  assert.ok(start >= 0 && end > start, "execution function must exist");
  const fn = source.slice(start, end);
  assert.match(fn, /task\\.agent_status !== "ACTIVE"/);
  assert.match(fn, /UPDATE tasks SET status = 'IN_PROGRESS'[\\s\\S]*?status IN \\('READY', 'REVISION'\\) RETURNING id/);
  assert.match(fn, /if \\(!claimed\\)/);
  assert.match(fn, /Tidak ada eksekusi duplikat/);
});
