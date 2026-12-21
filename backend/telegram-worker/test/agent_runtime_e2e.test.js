import test from "node:test";
import assert from "node:assert/strict";
import { dispatchTask, executeTask, reviewTask, approveTask } from "../src/index.js";

class MemoryD1 {
  constructor() {
    this.task = {
      id: "task-12345678",
      workspace: "HQ",
      title: "Prepare an internal research brief",
      instruction: "Prepare a concise internal research brief. Do not publish or contact anyone.",
      status: "CREATED",
      assigned_agent_id: "research-analyst",
      owner_chat_id: "12345",
      acceptance_criteria: JSON.stringify(["The brief answers the request", "Assumptions and limitations are stated"])
    };
    this.agent = {
      id: "research-analyst",
      name: "Research Analyst",
      role: "Research",
      description: "Internal research and synthesis",
      instructions: "Use only information available in the task context.",
      status: "ACTIVE"
    };
    this.run = null;
    this.review = null;
    this.usage = [];
    this.events = [];
  }

  prepare(sql) {
    const db = this;
    let args = [];
    return {
      bind(...values) { args = values; return this; },
      async first() {
        if (sql.includes("FROM workflow_run_tasks wrt JOIN workflow_runs")) return null;
        if (sql.includes("FROM workflow_run_tasks WHERE task_id")) return null;
        if (sql.includes("FROM cost_policy")) return { paid_execution_enabled: 0, monthly_budget_usd: 0 };
        if (sql.includes("FROM agents WHERE id = ? AND status = 'ACTIVE'")) return db.agent;
        if (sql.includes("FROM task_runs WHERE task_id = ? ORDER BY started_at DESC LIMIT 1")) return db.run;
        if (sql.includes("FROM task_reviews WHERE task_id = ? ORDER BY created_at DESC LIMIT 1")) return db.review;
        return null;
      },
      async all() {
        if (sql.includes("FROM tasks WHERE owner_chat_id = ? AND id LIKE ?")) return { results: [db.task] };
        if (sql.includes("FROM tasks t LEFT JOIN agents a")) return { results: [{ ...db.task, agent_name: db.agent.name, role: db.agent.role, description: db.agent.description, agent_instructions: db.agent.instructions }] };
        if (sql.includes("FROM task_dependencies")) return { results: [] };
        return { results: [] };
      },
      async run() {
        if (sql.startsWith("UPDATE tasks SET assigned_agent_id")) {
          db.task.assigned_agent_id = args[0];
          db.task.status = "READY";
        } else if (sql.startsWith("INSERT INTO task_runs")) {
          db.run = { id: args[0], task_id: args[1], agent_id: args[2], status: "RUNNING", result: null };
        } else if (sql.startsWith("UPDATE tasks SET status = 'IN_PROGRESS'")) {
          db.task.status = "IN_PROGRESS";
        } else if (sql.startsWith("UPDATE task_runs SET status = 'SUCCEEDED'")) {
          db.run.status = "SUCCEEDED";
          db.run.result = args[0];
        } else if (sql.startsWith("UPDATE tasks SET status = 'WAITING_INPUT'")) {
          db.task.status = "WAITING_INPUT";
        } else if (sql.startsWith("UPDATE tasks SET status = 'COMPLETED'")) {
          db.task.status = "COMPLETED";
        } else if (sql.startsWith("INSERT INTO provider_usage")) {
          db.usage.push(args);
        } else if (sql.startsWith("INSERT INTO task_reviews")) {
          db.review = { id: args[0], task_id: args[1], run_id: args[2], outcome: args[3] };
        } else if (sql.startsWith("INSERT INTO task_events")) {
          db.events.push({ sql, args });
        }
        return { success: true };
      }
    };
  }

  async batch(statements) {
    for (const statement of statements) await statement.run();
    return { success: true };
  }
}

const freeEnv = (DB) => ({
  DB,
  AI_API_KEY: "test-only-placeholder",
  AI_EXECUTION_MODE: "free",
  AI_PROVIDER: "groq-compatible",
  AI_MODEL: "openai/gpt-oss-20b",
  AI_API_MODE: "chat_completions",
  AI_API_URL: "https://api.groq.com/openai/v1/chat/completions"
});

test("mock-provider lifecycle: dispatch -> execute -> QC review -> Owner approval", async () => {
  const DB = new MemoryD1();
  let providerCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(options.method, "POST");
    providerCalls++;
    return new Response(JSON.stringify({
      choices: [{ message: { content: "Research brief: findings, assumptions, and limitations are documented." } }],
      usage: { prompt_tokens: 120, completion_tokens: 45 }
    }), { status: 200, headers: { "content-type": "application/json" } });
  };

  try {
    const dispatch = await dispatchTask(freeEnv(DB), "12345", "task-123");
    assert.match(dispatch, /diarahkan ke Research Analyst/);
    assert.equal(DB.task.status, "READY");

    const execution = await executeTask(freeEnv(DB), "12345", "task-123");
    assert.match(execution, /menunggu pemeriksaan Owner/);
    assert.equal(DB.task.status, "WAITING_INPUT");
    assert.equal(DB.run.status, "SUCCEEDED");
    assert.equal(providerCalls, 1);
    assert.equal(DB.usage.length, 1);

    const review = await reviewTask(freeEnv(DB), "12345", "task-123");
    assert.match(review, /Outcome: NEEDS_OWNER_REVIEW/);
    assert.equal(DB.review.outcome, "NEEDS_OWNER_REVIEW");

    const approval = await approveTask(freeEnv(DB), "12345", "task-123");
    assert.match(approval, /disetujui Owner/);
    assert.equal(DB.task.status, "COMPLETED");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("unconfigured provider blocks execution before database access or network calls", async () => {
  let touchedDatabase = false;
  let networkCalls = 0;
  const DB = {
    prepare() {
      touchedDatabase = true;
      throw new Error("Database must not be reached before provider configuration check.");
    }
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    networkCalls++;
    throw new Error("Network must not be reached.");
  };
  try {
    const result = await executeTask({ DB }, "12345", "task-123");
    assert.match(result, /provider AI belum dikonfigurasi/);
    assert.equal(touchedDatabase, false);
    assert.equal(networkCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
