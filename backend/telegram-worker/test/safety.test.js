import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const repairMigration = await readFile(new URL("../migrations/0007_bounded_repair.sql", import.meta.url), "utf8");
const verificationMigration = await readFile(new URL("../migrations/0008_verification.sql", import.meta.url), "utf8");
const artifactMigration = await readFile(new URL("../migrations/0009_task_artifacts.sql", import.meta.url), "utf8");
const employeeMigration = await readFile(new URL("../migrations/0010_ai_employee_profiles.sql", import.meta.url), "utf8");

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

test("free execution accepts only the approved Groq Free model and exact endpoint", async () => {
  const { freeProviderConfigurationError } = await import("../src/index.js");
  const base = {
    AI_API_KEY: "test-key",
    AI_MODEL: "test-model",
    AI_API_MODE: "chat_completions",
  };
  assert.equal(freeProviderConfigurationError({
    ...base,
    AI_PROVIDER: "groq-compatible",
    AI_MODEL: "openai/gpt-oss-20b",
    AI_API_URL: "https://api.groq.com/openai/v1/chat/completions",
  }), null);
  assert.match(freeProviderConfigurationError({
    ...base,
    AI_PROVIDER: "groq-compatible",
    AI_MODEL: "openai/gpt-oss-120b",
    AI_API_URL: "https://api.groq.com/openai/v1/chat/completions",
  }), /hanya openai.*gpt-oss-20b/);
  assert.match(freeProviderConfigurationError({
    ...base,
    AI_PROVIDER: "gemini-compatible",
    AI_MODEL: "gemini-test",
    AI_API_URL: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  }), /hanya mengizinkan Groq Free/);
  assert.match(freeProviderConfigurationError({
    ...base,
    AI_PROVIDER: "openai",
    AI_API_URL: "https://api.openai.com/v1/responses",
  }), /hanya mengizinkan Groq Free/);
  assert.match(freeProviderConfigurationError({
    ...base,
    AI_PROVIDER: "groq-compatible",
    AI_MODEL: "openai/gpt-oss-20b",
    AI_API_URL: "http://api.groq.com/openai/v1/chat/completions",
  }), /endpoint chat completions resmi Groq/);
  assert.match(freeProviderConfigurationError({
    ...base,
    AI_PROVIDER: "groq-compatible",
    AI_MODEL: "openai/gpt-oss-20b",
    AI_API_MODE: "responses",
    AI_API_URL: "https://api.groq.com/openai/v1/chat/completions",
  }), /hanya mengizinkan chat_completions/);
});

test("provider status does not silently default to a paid provider", async () => {
  const start = source.indexOf("async function providerStatus");
  const end = source.indexOf("async function taskResult", start);
  assert.ok(start >= 0 && end > start, "provider status function must exist");
  const fn = source.slice(start, end);
  assert.match(fn, /env\.AI_PROVIDER \|\| "belum dipilih"/);
  assert.match(fn, /env\.AI_PROVIDER && env\.AI_API_URL/);
});

test("Telegram Mini App authentication verifies HMAC, freshness, and Owner identity", async () => {
  const { validateTelegramInitData } = await import("../src/index.js");
  const token = "123456:test-bot-token";
  const ownerId = "987654321";
  const now = 1797073200;
  async function sign(fields) {
    const params = new URLSearchParams(fields);
    const check = [...params.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+"="+v).join("\n");
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("WebAppData"), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
    const secret = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(token));
    const hkey = await crypto.subtle.importKey("raw", secret, {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
    const digest = await crypto.subtle.sign("HMAC", hkey, new TextEncoder().encode(check));
    params.set("hash", [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join(""));
    return params.toString();
  }
  const fields = { auth_date: String(now), user: JSON.stringify({id:Number(ownerId),first_name:"Owner"}) };
  const valid = await sign(fields);
  assert.equal((await validateTelegramInitData(valid,{BOT_TOKEN:token,OWNER_USER_ID:ownerId},now)).ok,true);
  assert.equal((await validateTelegramInitData(valid,{BOT_TOKEN:token,OWNER_USER_ID:"111"},now)).reason,"not_owner");
  assert.equal((await validateTelegramInitData(valid,{BOT_TOKEN:token,OWNER_USER_ID:ownerId},now+3601)).reason,"expired");
  assert.equal((await validateTelegramInitData(valid+"&query_id=altered",{BOT_TOKEN:token,OWNER_USER_ID:ownerId},now)).reason,"bad_signature");
});


test("AI employee profiles define scoped PRB and Nara specialists", async () => {
  const { chooseAgent } = await import("../src/index.js");
  assert.equal(chooseAgent("PRB", "Buat strategi promosi TikTok"), "prb-marketing");
  assert.equal(chooseAgent("PRB", "Riset produk affiliate Shopee"), "prb-product-growth");
  assert.equal(chooseAgent("NARA", "Buat storyboard adegan horor"), "nara-production");
  assert.equal(chooseAgent("NARA", "Buat naskah episode baru"), "nara-script");
  assert.equal(chooseAgent("NARA", "Analisis retensi video"), "nara-distribution");
  for (const id of ["prb-marketing", "prb-product-growth", "prb-customer-insight", "nara-script", "nara-production", "nara-distribution", "shared-finance"]) {
    assert.ok(employeeMigration.includes("('" + id + "'"), "missing employee profile " + id);
  }
  assert.match(employeeMigration, /permission_scope/);
  assert.match(employeeMigration, /instructions/);
});


test("specialist profiles map to the five canonical visual employees", async () => {
  const mapping = await readFile(new URL("../migrations/0011_character_specialization_mapping.sql", import.meta.url), "utf8");
  const expected = [
    ["reno", "research-analyst", "prb-customer-insight"],
    ["luna", "nara-creative", "nara-script", "nara-production"],
    ["kaito", "platform-engineer"],
    ["mira", "prb-operations", "prb-marketing", "prb-product-growth"],
    ["raka", "shared-finance", "nara-distribution"],
    ["ai-manager", "hq-orchestrator"]
  ];
  for (const [character, ...ids] of expected) {
    assert.ok(mapping.includes("character_id = '" + character + "'"), "missing character mapping " + character);
    for (const id of ids) assert.ok(mapping.includes("'" + id + "'"), character + " missing " + id);
  }
  assert.match(source, /character_visual_identity/);
});

test("AI Manager orchestration is provider-gated, bounded, validated, and creates drafts only", () => {
  assert.ok(source.includes('case "/orchestrate"'), "orchestrate command must be registered");
  const start = source.indexOf("async function orchestrateTask");
  const end = source.indexOf("async function dispatchTask", start);
  assert.ok(start >= 0 && end > start, "orchestrator function must exist");
  const fn = source.slice(start, end);
  assert.match(fn, /executionMode !== "free" && executionMode !== "paid"/);
  assert.match(fn, /paidProviderConfigurationError/);
  assert.match(fn, /steps\.length < 2 \|\| steps\.length > 5/);
  assert.match(fn, /acceptance_criteria/);
  assert.match(fn, /AI_MANAGER_PLAN/);
  assert.match(fn, /SUBTASK/);
  assert.match(fn, /Belum ada sub-tugas dibuat/);
  assert.match(fn, /WORKFLOW SIAP/);
  assert.match(source, /max_completion_tokens: 1200/);
});


test("Groq GPT-OSS request uses documented strict JSON schema and avoids unsupported reasoning_format", async () => {
  const { buildGroqChatRequest } = await import("../src/index.js");
  const body = buildGroqChatRequest({
    agent_name: "AI Manager",
    role: "Orchestrator",
    description: "Create a plan",
    agent_instructions: "JSON only",
    workspace: "PRB",
    instruction: "Plan marketing campaign",
    output_format: "json"
  });
  assert.equal(body.model, "openai/gpt-oss-20b");
  assert.equal(body.max_completion_tokens, 1200);
  assert.equal(body.response_format.type, "json_schema");
  assert.equal(body.response_format.json_schema.strict, true);
  assert.deepEqual(body.response_format.json_schema.schema.required, ["steps"]);
  assert.ok(!("minItems" in body.response_format.json_schema.schema.properties.steps));
  assert.match(source, /steps\.length < 2 \|\| steps\.length > 5/);
  assert.ok(!("reasoning_format" in body));
  assert.ok(!("max_tokens" in body));
});

test("free Groq endpoint must match the exact official chat completions path", async () => {
  const { freeProviderConfigurationError } = await import("../src/index.js");
  const base = { AI_PROVIDER: "groq-compatible", AI_MODEL: "openai/gpt-oss-20b", AI_API_MODE: "chat_completions" };
  assert.equal(freeProviderConfigurationError({...base, AI_API_URL: "https://api.groq.com/openai/v1/chat/completions"}), null);
  assert.match(freeProviderConfigurationError({...base, AI_API_URL: "https://api.groq.com/other"}), /endpoint chat completions resmi Groq/);
  assert.match(freeProviderConfigurationError({...base, AI_API_URL: "https://api.groq.com/openai/v1/chat/completions?x=1"}), /endpoint chat completions resmi Groq/);
});


test("paid OpenAI mode is restricted to the approved Responses endpoint and priced model", async () => {
  const { paidProviderConfigurationError, estimateOpenAICostUsd } = await import("../src/index.js");
  const base = {
    AI_PROVIDER: "openai",
    AI_MODEL: "gpt-6-luna",
    AI_API_MODE: "responses",
    AI_API_URL: "https://api.openai.com/v1/responses",
  };
  assert.equal(paidProviderConfigurationError(base), null);
  assert.match(paidProviderConfigurationError({...base, AI_PROVIDER: "groq-compatible"}), /hanya mengizinkan OpenAI/);
  assert.match(paidProviderConfigurationError({...base, AI_MODEL: "gpt-6-sol"}), /hanya mengizinkan gpt-6-luna/);
  assert.match(paidProviderConfigurationError({...base, AI_API_URL: "https://example.com/v1/responses"}), /endpoint harus/);
  assert.equal(estimateOpenAICostUsd("gpt-6-luna", 1000000, 1000000), 0.6);
  assert.equal(estimateOpenAICostUsd("unpriced-model", 100, 100), null);
  assert.equal(estimateOpenAICostUsd("gpt-6-luna", null, 100), null);
  assert.equal(estimateOpenAICostUsd("gpt-6-luna", 100, undefined), null);
  assert.equal(estimateOpenAICostUsd("gpt-6-luna", -1, 100), null);
});

test("OpenAI budget preflight reads provider only after declaration and rejects missing token estimates", () => {
  const start = source.indexOf("async function executeTask");
  const end = source.indexOf("async function", start + 20);
  const fn = source.slice(start, end);
  const providerDeclaration = fn.indexOf('const provider = (env.AI_PROVIDER || "unconfigured").toLowerCase()');
  const providerUse = fn.indexOf('executionMode === "paid" && provider === "openai"');
  assert.ok(providerDeclaration >= 0 && providerUse > providerDeclaration);
  assert.match(source, /inputTokens === null \|\| inputTokens === undefined/);
});

test("OpenAI remains disabled until explicit paid execution and positive D1 budget approval", () => {
  assert.match(source, /AI_EXECUTION_MODE \|\| "disabled"/);
  assert.match(source, /paid_execution_enabled/);
  assert.match(source, /monthly_budget_usd/);
  assert.match(source, /openAIBudgetPreflight/);
  assert.match(source, /unpriced_calls/);
  assert.match(source, /request OpenAI sebelumnya tanpa token terukur/);
  assert.match(source, /Tidak ada API dipanggil/);
});


test("canonical specialist-to-character assignments are restored by migration 0013", async () => {
  const migration = await readFile(new URL("../migrations/0013_canonical_specialist_character_mapping.sql", import.meta.url), "utf8");
  const expected = [
    ["nara-production", "kaito", "Kaito"],
    ["prb-marketing", "luna", "Luna"],
    ["nara-distribution", "mira", "Mira"],
    ["prb-product-growth", "raka", "Raka"]
  ];
  for (const [agentId, characterId, characterName] of expected) {
    assert.ok(migration.includes("character_id = '" + characterId + "'"), "missing canonical character id for " + agentId);
    assert.ok(migration.includes("character_name = '" + characterName + "'"), "missing canonical character name for " + agentId);
    assert.ok(migration.includes("WHERE id = '" + agentId + "'"), "missing canonical agent mapping for " + agentId);
  }
});


test("Skills Engine schema contains its four core tables", async () => {
  const migration = await readFile(new URL("../migrations/0014_skills_engine_foundation.sql", import.meta.url), "utf8");
  for (const table of ["skills", "skill_versions", "agent_skill_assignments", "skill_execution_records"]) {
    assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS " + table), "missing table " + table);
  }
  assert.ok(migration.includes("UNIQUE (skill_id, version)"));
  assert.ok(migration.includes("trg_skill_versions_content_immutable"));
  assert.ok(migration.includes("trg_skill_versions_no_delete"));
  assert.ok(migration.includes("FOREIGN KEY (skill_id, skill_version_id)"));
  assert.ok(migration.includes("REFERENCES agents(id)"));
  assert.ok(migration.includes("REFERENCES tasks(id)"));
});

test("Skills Engine seeds skill versions and specialist assignments", async () => {
  const migration = await readFile(new URL("../migrations/0014_skills_engine_foundation.sql", import.meta.url), "utf8");
  const expected = [
    ["research-analyst", "skill-research-analysis"],
    ["research-analyst", "skill-fact-checking"],
    ["nara-script", "skill-creative-writing"],
    ["prb-marketing", "skill-marketing-campaign"],
    ["nara-production", "skill-storyboard-planning"],
    ["nara-distribution", "skill-distribution-analytics"],
    ["prb-operations", "skill-operations-design"],
    ["shared-finance", "skill-financial-analysis"],
    ["prb-product-growth", "skill-product-research"],
    ["hq-orchestrator", "skill-task-planning"],
    ["platform-engineer", "skill-technical-analysis"]
  ];
  for (const [agentId, skillId] of expected) {
    assert.ok(migration.includes("'" + agentId + "', '" + skillId + "'"), "missing assignment " + agentId);
  }
  assert.ok(migration.includes("INSERT OR IGNORE INTO skills"));
  assert.ok(migration.includes("INSERT OR IGNORE INTO skill_versions"));
  assert.ok(migration.includes("INSERT OR IGNORE INTO agent_skill_assignments"));
});

test("Skills Engine records are bounded and keep a provider-neutral metadata layer", async () => {
  const migration = await readFile(new URL("../migrations/0014_skills_engine_foundation.sql", import.meta.url), "utf8");
  assert.ok(migration.includes("length(input_summary) <= 2000"));
  assert.ok(migration.includes("length(output_summary) <= 4000"));
  assert.ok(migration.includes("length(error_message) <= 2000"));
  assert.ok(migration.includes("This migration creates metadata only"));
});


test("Memory Engine creates isolated records, immutable versions, and an audit ledger", async () => {
  const migration = await readFile(new URL("../migrations/0015_memory_engine_foundation.sql", import.meta.url), "utf8");
  for (const table of ["memory_records", "memory_versions", "memory_events"]) {
    assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS " + table), "missing table " + table);
  }
  assert.ok(migration.includes("idx_memory_versions_one_active"));
  assert.ok(migration.includes("trg_memory_versions_content_immutable"));
  assert.ok(migration.includes("trg_memory_versions_require_owner_approval"));
  assert.ok(migration.includes("reviewed_by = 'OWNER'"));
  assert.ok(migration.includes("trg_memory_versions_no_delete"));
  assert.ok(migration.includes("trg_memory_events_no_update"));
  assert.ok(migration.includes("trg_memory_events_no_delete"));
});

test("Memory Engine enforces workspace boundaries and Owner-only private memory", async () => {
  const migration = await readFile(new URL("../migrations/0015_memory_engine_foundation.sql", import.meta.url), "utf8");
  assert.ok(migration.includes("workspace IN ('HQ', 'PRB', 'NARA')"));
  assert.ok(migration.includes("access_scope IN ('OWNER_ONLY', 'HQ_SHARED', 'WORKSPACE_ONLY')"));
  assert.ok(migration.includes("(workspace = 'HQ' AND access_scope IN ('OWNER_ONLY', 'HQ_SHARED'))"));
  assert.ok(migration.includes("(workspace IN ('PRB', 'NARA') AND access_scope IN ('OWNER_ONLY', 'WORKSPACE_ONLY'))"));
  assert.ok(migration.includes("trg_memory_records_scope_immutable"));
  assert.ok(migration.includes("status TEXT NOT NULL DEFAULT 'PROPOSED'"));
  assert.ok(migration.includes("reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL"));
});

test("Memory Engine preserves provenance, confidence, retention, and review history", async () => {
  const migration = await readFile(new URL("../migrations/0015_memory_engine_foundation.sql", import.meta.url), "utf8");
  assert.ok(migration.includes("source_task_id TEXT REFERENCES tasks(id)"));
  assert.ok(migration.includes("source_agent_id TEXT REFERENCES agents(id)"));
  assert.ok(migration.includes("confidence REAL NOT NULL DEFAULT 1.0"));
  assert.ok(migration.includes("retention_policy TEXT NOT NULL DEFAULT 'UNTIL_REPLACED'"));
  assert.ok(migration.includes("details_json TEXT NOT NULL DEFAULT '{}'"));
  assert.ok(migration.includes("memory_events"));
});

test("Memory Engine migration does not seed private data or activate retrieval infrastructure", async () => {
  const migration = await readFile(new URL("../migrations/0015_memory_engine_foundation.sql", import.meta.url), "utf8");
  assert.doesNotMatch(migration, /INSERT INTO memory_records/i);
  assert.doesNotMatch(migration, /CREATE VIRTUAL TABLE/i);
  assert.doesNotMatch(migration, /CREATE VIRTUAL TABLE|https?:/i);
  const spec = await readFile(new URL("../../../workspaces/ai-virtual-office/docs/MEMORY_ENGINE_SPEC.md", import.meta.url), "utf8");
  assert.match(spec, /PRB.*Nara Quiet knowledge separated/);
  assert.match(spec, /OWNER_ONLY/);
  assert.match(spec, /No automatic memory writes/);
});


test("Workflow Engine foundation adds explicit runs, membership, dependencies, and audit history", async () => {
  const migration = await readFile(new URL("../migrations/0016_workflow_orchestration_foundation.sql", import.meta.url), "utf8");
  for (const table of ["workflow_runs", "workflow_run_tasks", "task_dependencies", "task_assignment_events", "workflow_events"]) {
    assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS " + table), "missing table " + table);
  }
  assert.ok(migration.includes("idx_workflow_runs_one_open_per_root"));
  assert.ok(migration.includes("trg_workflow_runs_workspace_matches_root"));
  assert.ok(migration.includes("trg_workflow_run_tasks_validate_membership"));
  assert.ok(migration.includes("trg_task_dependencies_validate_graph"));
  assert.ok(migration.includes("WITH RECURSIVE reachable"));
  assert.ok(migration.includes("legacy-workflow-"));
  assert.ok(migration.includes("ROW_NUMBER() OVER"));
  assert.ok(migration.includes("LAG(t.id)"));
  assert.ok(migration.includes("Imported from existing AI Manager plan"));
  assert.ok(migration.includes("status IN ('IN_PROGRESS', 'READY')"));
});

test("Workflow Engine protects workspace isolation and dependency integrity", async () => {
  const migration = await readFile(new URL("../migrations/0016_workflow_orchestration_foundation.sql", import.meta.url), "utf8");
  assert.ok(migration.includes("workflow workspace must match root task workspace"));
  assert.ok(migration.includes("workflow task membership or role is invalid"));
  assert.ok(migration.includes("dependency tasks must belong to the same workflow"));
  assert.ok(migration.includes("workflow dependency cycle detected"));
  assert.ok(migration.includes("CHECK (task_id <> depends_on_task_id)"));
});

test("Workflow Engine preserves lifecycle and assignment audit records", async () => {
  const migration = await readFile(new URL("../migrations/0016_workflow_orchestration_foundation.sql", import.meta.url), "utf8");
  assert.ok(migration.includes("trg_workflow_runs_valid_transition"));
  assert.ok(migration.includes("trg_workflow_events_no_update"));
  assert.ok(migration.includes("trg_workflow_events_no_delete"));
  assert.ok(migration.includes("trg_task_assignment_events_no_update"));
  assert.ok(migration.includes("trg_task_assignment_events_no_delete"));
  assert.ok(migration.includes("trg_task_dependencies_immutable"));
  assert.ok(migration.includes("trg_task_dependencies_no_delete"));
  assert.ok(migration.includes("trg_workflow_run_tasks_no_update"));
  assert.ok(migration.includes("trg_workflow_run_tasks_no_delete"));
  assert.ok(migration.includes("trg_workflow_runs_identity_immutable"));
});

test("Workflow Engine foundation does not enable scheduler, retries, or provider execution", async () => {
  const migration = await readFile(new URL("../migrations/0016_workflow_orchestration_foundation.sql", import.meta.url), "utf8");
  assert.doesNotMatch(migration, /CREATE TRIGGER[^;]*(?:AUTOMATIC|SCHEDULE|RETRY)/i);
  assert.doesNotMatch(migration, /https?:\/\//i);
  const spec = await readFile(new URL("../../../workspaces/ai-virtual-office/docs/WORKFLOW_ORCHESTRATION_SPEC.md", import.meta.url), "utf8");
  assert.match(spec, /Existing capabilities retained/);
  assert.match(spec, /Dependency cycles are rejected/);
  assert.match(spec, /automatic retries/);
  assert.match(spec, /Existing provider and cost-controller checks remain in force/);
});


test("Workflow orchestration creates a persisted run and ordered finish-to-start dependencies", () => {
  const start = source.indexOf("async function orchestrateTask");
  const end = source.indexOf("async function dispatchTask", start);
  const fn = source.slice(start, end);
  assert.match(fn, /INSERT INTO workflow_runs/);
  assert.match(fn, /INSERT INTO workflow_run_tasks/);
  assert.match(fn, /INSERT INTO task_dependencies/);
  assert.match(fn, /FINISH_TO_START/);
  assert.match(fn, /Initial specialist assignment/);
  assert.match(fn, /await env\.DB\.batch\(statements\)/);
  assert.match(source, /case "\/workflow"/);
});

test("Workflow dependency guard blocks incomplete prerequisites and non-runnable workflow states", async () => {
  const { workflowGuard } = await import("../src/index.js");
  const makeEnv = (membership, blockers = []) => ({
    DB: {
      prepare(sql) {
        return {
          bind() {
            return {
              first: async () => membership,
              all: async () => ({ results: blockers })
            };
          }
        };
      }
    }
  });
  const pending = await workflowGuard(
    makeEnv({workflow_id:"wf-12345678",task_role:"SUBTASK",workflow_status:"RUNNING"}, [
      {id:"task-12345678",title:"Prerequisite",status:"WAITING_INPUT"}
    ]),
    "task-next"
  );
  assert.equal(pending.ok, false);
  assert.match(pending.message, /belum COMPLETED/);

  const ready = await workflowGuard(
    makeEnv({workflow_id:"wf-12345678",task_role:"SUBTASK",workflow_status:"RUNNING"}),
    "task-next"
  );
  assert.equal(ready.ok, true);

  const ownerGate = await workflowGuard(
    makeEnv({workflow_id:"wf-12345678",task_role:"SUBTASK",workflow_status:"WAITING_OWNER"}),
    "task-next"
  );
  assert.equal(ownerGate.ok, false);

  const root = await workflowGuard(
    makeEnv({workflow_id:"wf-12345678",task_role:"ROOT",workflow_status:"READY"}),
    "task-root"
  );
  assert.equal(root.ok, false);
  assert.match(root.message, /root workflow/);
});

test("Dispatch and execution both enforce workflow dependency gates", () => {
  const dispatchStart = source.indexOf("async function dispatchTask");
  const dispatchEnd = source.indexOf("export function freeProviderConfigurationError", dispatchStart);
  const dispatch = source.slice(dispatchStart, dispatchEnd);
  assert.match(dispatch, /workflowGuard\(env, task\.id\)/);
  assert.match(dispatch, /task_assignment_events/);
  assert.match(dispatch, /TASK_DISPATCHED/);

  const executeStart = source.indexOf("async function executeTask");
  const executeEnd = source.indexOf("async function costReport", executeStart);
  const execute = source.slice(executeStart, executeEnd);
  assert.match(execute, /workflowGuard\(env, task\.id\)/);
  assert.match(execute, /workflow_status === "READY" && task.status === "READY"/);
});

test("Owner approval, rejection, failure, and cancellation synchronize workflow lifecycle", () => {
  assert.match(source, /recordWorkflowWaitingOwner\(env, task\.id\)/);
  assert.match(source, /recordWorkflowTaskCompleted\(env, task\.id\)/);
  assert.match(source, /recordWorkflowOwnerRejection\(env, task\.id, reason\)/);
  assert.match(source, /recordWorkflowTaskFailure\(env, task\.id, message\)/);
  assert.match(source, /after_owner_approval/);
  assert.match(source, /after_owner_rejection/);
  assert.match(source, /WORKFLOW_COMPLETED/);
});

test("Workflow runtime does not add automatic retries or scheduler execution", () => {
  const start = source.indexOf("export async function workflowGuard");
  const end = source.indexOf("export function freeProviderConfigurationError", start);
  const runtime = source.slice(start, end);
  assert.doesNotMatch(runtime, /setTimeout|cron|automatic_retry|retryCount/i);
  assert.match(runtime, /WAITING_OWNER/);
  assert.match(runtime, /workflow_runs SET status = 'FAILED'/);
});



test("Scheduler starts paused and only materializes tasks behind an explicit feature flag", async () => {
  const migration = await readFile(new URL("../migrations/0017_scheduler_foundation.sql", import.meta.url), "utf8");
  for (const fragment of ["status TEXT NOT NULL DEFAULT 'PAUSED'", "interval_minutes BETWEEN 5 AND 10080 AND interval_minutes % 5 = 0", "UNIQUE(schedule_id, scheduled_for)", "trg_schedule_occurrences_no_update", "trg_schedule_events_no_delete", "trg_schedule_identity_immutable"]) {
    assert.ok(migration.includes(fragment), "missing scheduler invariant: " + fragment);
  }
  assert.ok(source.includes('case "/schedule"'));
  assert.ok(source.includes('SCHEDULER_ENABLED !== "true"'));
  assert.ok(source.includes("export async function runDueSchedules"));
  assert.ok(source.includes("LIMIT 10"));
  const runnerStart = source.indexOf("export async function runDueSchedules");
  const runnerEnd = source.indexOf("async function handleMessage", runnerStart);
  const runner = source.slice(runnerStart, runnerEnd);
  assert.ok(!runner.includes("executeTask("));
  assert.ok(!runner.includes("fetch("));
});

test("Scheduler documentation and runtime explicitly prohibit automatic AI execution", async () => {
  const spec = await readFile(new URL("../../../workspaces/ai-virtual-office/docs/SCHEDULER_SPEC.md", import.meta.url), "utf8");
  for (const phrase of ["New schedules start PAUSED", "does not execute Agents or call AI providers", "SCHEDULER_ENABLED=true", "not dispatched, executed, approved, published"]) {
    assert.ok(spec.includes(phrase), "missing scheduler boundary: " + phrase);
  }
});

test("Scheduler runner is inert when disabled and materializes only ordinary tasks when enabled", async () => {
  const { runDueSchedules } = await import("../src/index.js");
  assert.deepEqual(await runDueSchedules({ SCHEDULER_ENABLED: "false" }), { disabled: true, created: 0 });
  let batches = 0;
  const db = {
    prepare(sql) {
      return { bind() { return { all: async () => ({ results: [{
        id: "schedule-1", owner_chat_id: "owner", workspace: "NARA",
        instruction: "Prepare storyboard", interval_minutes: 60,
        next_run_at: "2026-12-18T00:00:00.000Z"
      }] }) }; } };
    },
    async batch(statements) { batches++; assert.equal(statements.length, 5); return []; }
  };
  const result = await runDueSchedules({ SCHEDULER_ENABLED: "true", DB: db }, new Date("2026-12-18T00:05:00.000Z"));
  assert.equal(result.created, 1);
  assert.equal(result.considered, 1);
  assert.equal(batches, 1);
});

test("Runtime tool resolver enforces Agent status, workspace, permission scope, assignment, and approval gates", async () => {
  const { resolveAgentTools } = await import("../src/index.js");
  const rows = [
    {id:"tool-task-read",slug:"task_read",name:"Read Task",description:"Read task",handler_key:"TASK_READ",execution_mode:"READ_ONLY",required_scope:"READ",approval_required:0,status:"ACTIVE",assignment_id:"grant-1",assignment_status:"ACTIVE"},
    {id:"tool-artifact-draft-create",slug:"artifact_draft_create",name:"Draft Artifact",description:"Create draft",handler_key:"ARTIFACT_DRAFT_CREATE",execution_mode:"DRAFT_WRITE",required_scope:"DRAFT",approval_required:1,status:"ACTIVE",assignment_id:"grant-2",assignment_status:"ACTIVE"},
    {id:"tool-external-publish",slug:"external_publish",name:"Publish",description:"External",handler_key:"DISABLED",execution_mode:"EXTERNAL_ACTION",required_scope:"EXTERNAL_ACTION",approval_required:1,status:"ACTIVE",assignment_id:"grant-3",assignment_status:"ACTIVE"}
  ];
  const makeEnv = (agent) => ({DB:{prepare(sql){return {bind(){return {
    first:async()=>agent,
    all:async()=>({results:rows})
  };}};}}});
  const readAgent = {id:"research-analyst",status:"ACTIVE",workspaces:'["HQ","PRB"]',permission_scope:"READ"};
  const allowed = await resolveAgentTools(makeEnv(readAgent),"research-analyst","HQ");
  assert.deepEqual(allowed.allowed.map(x=>x.slug),["task_read"]);
  assert.ok(allowed.blocked.some(x=>x.includes("external actions are disabled")));
  assert.deepEqual((await resolveAgentTools(makeEnv(readAgent),"research-analyst","NARA")).allowed,[]);
  assert.deepEqual((await resolveAgentTools(makeEnv({...readAgent,status:"PAUSED"}),"research-analyst","HQ")).allowed,[]);
  const draftAgent = {...readAgent,permission_scope:"DRAFT"};
  const draft = await resolveAgentTools(makeEnv(draftAgent),"research-analyst","HQ");
  assert.deepEqual(draft.allowed.map(x=>x.slug),["task_read"]);
  assert.ok(draft.blocked.some(x=>x.includes("Owner approval is not implemented")));
});

test("Tool registry command is Owner-only and provider requests remain tool-free", () => {
  assert.ok(source.includes('case "/tools"'));
  assert.ok(source.includes("Registry hanya dapat dilihat Owner"));
  assert.match(source, /You have no external tools in this run/);
  assert.match(source, /function buildGroqChatRequest/);
  assert.doesNotMatch(source.slice(source.indexOf("function buildGroqChatRequest"), source.indexOf("async function callAIProvider")), /tools:/);
});
