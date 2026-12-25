import test from "node:test";
import assert from "node:assert/strict";
import { escapeHtml, summarizeDashboard } from "../../../workspaces/ai-virtual-office/dashboard-live.js";

test("dashboard summary uses only the supplied live registry and task rows", () => {
  const result = summarizeDashboard([
    { id: "agent-a", status: "ACTIVE" },
    { id: "agent-b", status: "PAUSED" },
    { id: "agent-c", status: "ACTIVE" }
  ], [
    { id: "task-a", status: "COMPLETED" },
    { id: "task-b", status: "CREATED" },
    { id: "task-c", status: "WAITING_OWNER" }
  ]);
  assert.deepEqual(result, {
    agentCount: 3,
    activeAgents: 2,
    taskCount: 3,
    openTasks: 2,
    completedTasks: 1,
    statusCounts: { COMPLETED: 1, CREATED: 1, WAITING_OWNER: 1 }
  });
});

test("dashboard summary treats absent collections as empty and never invents activity", () => {
  assert.deepEqual(summarizeDashboard(null, undefined), {
    agentCount: 0,
    activeAgents: 0,
    taskCount: 0,
    openTasks: 0,
    completedTasks: 0,
    statusCounts: {}
  });
});

test("dashboard HTML escaping protects live Agent and task values", () => {
  assert.equal(escapeHtml('<script>"x"&\'y\'</script>'), "&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;");
});
