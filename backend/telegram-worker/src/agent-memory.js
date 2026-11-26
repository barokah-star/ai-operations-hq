const SCOPES = {
  hq: ["HQ", "hq-orchestrator"],
  prb: ["PRB", "prb-operations"],
  nara: ["NARA", "nara-creative"],
  research: ["HQ", "research-analyst"],
  engineering: ["HQ", "platform-engineer"],
};

export async function rememberAgent(env, chatId, input) {
  const parts = input.trim().split(/\s+/);
  const scope = (parts.shift() || "").toLowerCase();
  const payload = parts.join(" ").trim();
  const separator = payload.indexOf("|");
  if (!SCOPES[scope] || separator < 1) return "Format: /remember <hq|prb|nara|research|engineering> <judul | informasi>";
  const key = payload.slice(0, separator).trim();
  const value = payload.slice(separator + 1).trim();
  if (!key || !value || key.length > 120 || value.length > 1500) return "Judul maksimal 120 karakter; isi maksimal 1.500 karakter.";
  const [workspace, agentId] = SCOPES[scope];
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO agent_memory (id, owner_chat_id, workspace, agent_id, memory_key, memory_value, created_by) VALUES (?, ?, ?, ?, ?, ?, 'OWNER')").bind(id, String(chatId), workspace, agentId, key, value).run();
  await env.DB.prepare("INSERT INTO agent_memory_events (id, memory_id, owner_chat_id, event_type, details) VALUES (?, ?, ?, 'MEMORY_CREATED', ?)").bind(crypto.randomUUID(), id, String(chatId), key).run();
  return "Memori tersimpan. Scope: " + scope + ". ID: " + id.slice(0, 8);
}

export async function listAgentMemory(env, chatId, scope = "hq") {
  const selected = SCOPES[String(scope).toLowerCase()];
  if (!selected) return "Scope: hq, prb, nara, research, engineering.";
  const rows = await env.DB.prepare("SELECT id, memory_key, memory_value FROM agent_memory WHERE owner_chat_id = ? AND workspace = ? AND agent_id = ? AND status = 'ACTIVE' ORDER BY created_at DESC LIMIT 20").bind(String(chatId), selected[0], selected[1]).all();
  if (!rows.results?.length) return "Belum ada memori aktif untuk scope " + scope + ".";
  return "MEMORI " + String(scope).toUpperCase() + "\n\n" + rows.results.map(x => "[" + x.id.slice(0,8) + "] " + x.memory_key + "\n" + x.memory_value).join("\n\n");
}

export async function archiveAgentMemory(env, chatId, short) {
  const rows = await env.DB.prepare("SELECT id, memory_key FROM agent_memory WHERE owner_chat_id = ? AND id LIKE ? AND status = 'ACTIVE' LIMIT 2").bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Memori aktif tidak ditemukan.";
  if (rows.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa memori.";
  const memory = rows.results[0];
  await env.DB.prepare("UPDATE agent_memory SET status = 'ARCHIVED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND owner_chat_id = ?").bind(memory.id, String(chatId)).run();
  await env.DB.prepare("INSERT INTO agent_memory_events (id, memory_id, owner_chat_id, event_type, details) VALUES (?, ?, ?, 'MEMORY_ARCHIVED', ?)").bind(crypto.randomUUID(), memory.id, String(chatId), memory.memory_key).run();
  return "Memori diarsipkan: " + memory.memory_key;
}

export async function getAgentMemoryContext(env, chatId, workspace, agentId) {
  const rows = await env.DB.prepare("SELECT memory_key, memory_value FROM agent_memory WHERE owner_chat_id = ? AND status = 'ACTIVE' AND ((workspace = ? AND agent_id = ?) OR (workspace = 'HQ' AND agent_id = 'hq-orchestrator')) ORDER BY created_at DESC LIMIT 12").bind(String(chatId), workspace, agentId).all();
  return (rows.results || []).map(x => x.memory_key + ": " + x.memory_value).join("\n").slice(0, 6000);
}
