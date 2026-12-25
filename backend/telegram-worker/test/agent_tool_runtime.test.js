import test from "node:test";
import assert from "node:assert/strict";
import { getAgentToolDefinitions, executeAgentTool } from "../src/index.js";

class ToolRuntimeD1 {
  constructor() {
    this.executions = [];
    this.task = {
      id: "task-12345678",
      workspace: "HQ",
      title: "Internal task",
      instruction: "Read-only test task",
      status: "READY",
      priority: "NORMAL",
      assigned_agent_id: "research-analyst",
      created_at: "2026-12-24T00:00:00Z",
      updated_at: "2026-12-24T00:00:00Z"
    };
    this.agent = {
      id: "research-analyst",
      status: "ACTIVE",
      workspaces: JSON.stringify(["HQ"]),
      permission_scope: "READ"
    };
    this.tool = {
      id: "tool-task-read",
      slug: "task_read",
      name: "Read Task",
      description: "Read one task summary within the assigned Owner scope.",
      handler_key: "TASK_READ",
      execution_mode: "READ_ONLY",
      required_scope: "READ",
      approval_required: 0,
      status: "ACTIVE",
      input_schema_json: JSON.stringify({
        type: "object",
        required: ["task_id"],
        properties: { task_id: { type: "string", maxLength: 64 } },
        additionalProperties: false
      }),
      output_schema_json: "{}",
      assignment_id: "ata-research-task-read",
      assignment_status: "ACTIVE"
    };
  }

  prepare(sql) {
    const db = this;
    let args = [];
    return {
      bind(...values) { args = values; return this; },
      async first() {
        if (sql.includes("FROM agents WHERE id=?")) return db.agent;
        if (sql.includes("FROM tasks WHERE id=? AND workspace=? AND owner_chat_id=?")) {
          return args[0] === db.task.id && args[1] === db.task.workspace && args[2] === "owner-1" ? db.task : null;
        }
        return null;
      },
      async all() {
        if (sql.includes("FROM agent_tool_assignments")) return { results: [db.tool] };
        return { results: [] };
      },
      async run() {
        if (sql.includes("INSERT INTO tool_execution_records")) db.executions.push(args);
        return { success: true };
      }
    };
  }
}

test("Agent receives only assigned tools in its authorized workspace", async () => {
  const DB = new ToolRuntimeD1();
  const definitions = await getAgentToolDefinitions({ DB }, "research-analyst", "HQ");
  assert.equal(definitions.length, 1);
  assert.equal(definitions[0].name, "task_read");
  assert.equal(definitions[0].parameters.required[0], "task_id");

  const denied = await getAgentToolDefinitions({ DB }, "research-analyst", "NARA");
  assert.deepEqual(denied, []);
});

test("Agent tool runtime validates input and executes an authorized read-only handler", async () => {
  const DB = new ToolRuntimeD1();
  const result = await executeAgentTool(
    { DB },
    { agentId: "research-analyst", workspace: "HQ", ownerChatId: "owner-1" },
    "task_read",
    { task_id: "task-12345678" }
  );
  assert.equal(result.ok, true);
  assert.equal(result.result.task.id, "task-12345678");
  assert.equal(DB.executions.length, 1);
  assert.equal(DB.executions[0][5], "SUCCEEDED");
});

test("Agent tool runtime rejects invalid input and cross-owner task access", async () => {
  const DB = new ToolRuntimeD1();
  const invalid = await executeAgentTool(
    { DB },
    { agentId: "research-analyst", workspace: "HQ", ownerChatId: "owner-1" },
    "task_read",
    {}
  );
  assert.equal(invalid.ok, false);
  assert.match(invalid.error, /task_id is required/);
  assert.equal(DB.executions.length, 0);

  const denied = await executeAgentTool(
    { DB },
    { agentId: "research-analyst", workspace: "HQ", ownerChatId: "another-owner" },
    "task_read",
    { task_id: "task-12345678" }
  );
  assert.equal(denied.ok, false);
  assert.match(denied.error, /Task not found/);
  assert.equal(DB.executions.length, 1);
  assert.equal(DB.executions[0][5], "FAILED");
});
