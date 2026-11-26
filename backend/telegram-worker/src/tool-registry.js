const MAX_FILE_CHARS = 8000;
const MAX_ARTIFACT_CHARS = 3500;

function allowedReadPath(workspace, path) {
  const p = String(path || "").replace(/^\/+/, "");
  const root = workspace === "PRB" ? "workspaces/prb/" : workspace === "NARA" ? "workspaces/nara/" : "artifacts/";
  if (!p || p.length > 180 || p.includes(String.fromCharCode(92))) return false;
  if (p.split("/").some(x => !x || x === "." || x === "..")) return false;
  return p.startsWith(root) && /\.(md|txt|json|csv)$/i.test(p);
}

async function githubReadFile(env, workspace, path) {
  if (!env.GITHUB_TOKEN) throw new Error("GitHub read tool is unavailable: token is not configured.");
  if (!allowedReadPath(workspace, path)) throw new Error("Path is outside the task workspace read allowlist.");
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch("https://api.github.com/repos/barokah-star/ai-operations-hq/contents/" + encoded + "?ref=main", {
    headers: { accept: "application/vnd.github+json", authorization: "Bearer " + env.GITHUB_TOKEN, "x-github-api-version": "2022-11-28" }
  });
  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch {}
  if (!response.ok) throw new Error("GitHub API " + response.status + ": " + String(data.message || "read failed").slice(0, 180));
  if (data.type !== "file" || typeof data.content !== "string") throw new Error("Requested path is not a regular file.");
  const content = atob(data.content.replace(/\s/g, ""));
  const bytes = Uint8Array.from(content, c => c.charCodeAt(0));
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  return { path, content: decoded.slice(0, MAX_FILE_CHARS), truncated: decoded.length > MAX_FILE_CHARS, size: decoded.length };
}

export async function executeOwnerReadTool(env, chatId, taskShort, toolName, input) {
  const tasks = await env.DB.prepare("SELECT id, workspace, status FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), taskShort + "%").all();
  if (!tasks.results?.length) return "Task tidak ditemukan.";
  if (tasks.results.length > 1) return "ID task ambigu. Tambahkan karakter ID.";
  const task = tasks.results[0];
  const runId = crypto.randomUUID();
  let outcome = "BLOCKED";
  let summary = "";
  try {
    if (toolName === "github.read_file") {
      const result = await githubReadFile(env, task.workspace, input.trim());
      outcome = "SUCCEEDED";
      summary = JSON.stringify(result);
    } else if (toolName === "task.list_artifacts") {
      const rows = await env.DB.prepare("SELECT id, title, status, content_sha256, created_at FROM task_artifacts WHERE task_id = ? ORDER BY created_at DESC LIMIT 20").bind(task.id).all();
      outcome = "SUCCEEDED";
      summary = JSON.stringify(rows.results || []);
    } else if (toolName === "task.read_artifact") {
      const rows = await env.DB.prepare("SELECT id, title, content, status, content_sha256 FROM task_artifacts WHERE task_id = ? AND id LIKE ? LIMIT 2").bind(task.id, input.trim() + "%").all();
      if (!rows.results?.length) throw new Error("Artifact not found on this task.");
      if (rows.results.length > 1) throw new Error("Artifact ID is ambiguous.");
      outcome = "SUCCEEDED";
      const item = rows.results[0];
      summary = JSON.stringify({ ...item, content: item.content.slice(0, MAX_ARTIFACT_CHARS), truncated: item.content.length > MAX_ARTIFACT_CHARS });
    } else {
      throw new Error("Tool is not in the read-only allowlist.");
    }
  } catch (error) {
    outcome = error.message.includes("allowlist") || error.message.includes("not in the read-only") ? "BLOCKED" : "FAILED";
    summary = String(error.message || error).slice(0, 500);
  }
  await env.DB.prepare("INSERT INTO agent_tool_runs (id, task_id, owner_chat_id, tool_name, input_summary, outcome, result_summary) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(runId, task.id, String(chatId), toolName, input.trim().slice(0, 200), outcome, summary.slice(0, 9000)).run();
  await env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'AGENT_TOOL_EXECUTED', 'OWNER_TOOL_GATE', ?)").bind(crypto.randomUUID(), task.id, JSON.stringify({ tool: toolName, outcome, run_id: runId })).run();
  return "TOOL " + outcome + "\nTask: " + task.id.slice(0,8) + "\nTool: " + toolName + "\nRun: " + runId.slice(0,8) + "\n\n" + summary.slice(0, 3500);
}

export async function listOwnerToolRuns(env, chatId, taskShort) {
  const tasks = await env.DB.prepare("SELECT id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), taskShort + "%").all();
  if (!tasks.results?.length) return "Task tidak ditemukan.";
  if (tasks.results.length > 1) return "ID task ambigu. Tambahkan karakter ID.";
  const rows = await env.DB.prepare("SELECT tool_name, outcome, input_summary, result_summary, created_at FROM agent_tool_runs WHERE task_id = ? AND owner_chat_id = ? ORDER BY created_at DESC LIMIT 15").bind(tasks.results[0].id, String(chatId)).all();
  if (!rows.results?.length) return "Belum ada pemanggilan tool untuk task ini.";
  return "RIWAYAT TOOL " + tasks.results[0].id.slice(0,8) + "\n\n" + rows.results.map((x, i) => (i + 1) + ". " + x.tool_name + " · " + x.outcome + "\nInput: " + x.input_summary + "\nWaktu: " + x.created_at + "\nHasil: " + String(x.result_summary || "").slice(0, 220)).join("\n\n");
}
