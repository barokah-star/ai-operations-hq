export async function createSubtask(env, chatId, input) {
  const parts = input.trim().split(/\s+/);
  const parentShort = parts.shift();
  const instruction = parts.join(" ").trim();
  if (!parentShort || !instruction) return "Format: /subtask <parent-id> <instruksi>";
  if (instruction.length > 4000) return "Instruksi maksimal 4.000 karakter.";
  const rows = await env.DB.prepare("SELECT id, workspace, status FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), parentShort + "%").all();
  if (!rows.results?.length) return "Parent task tidak ditemukan.";
  if (rows.results.length > 1) return "ID parent ambigu.";
  const parent = rows.results[0];
  if (["COMPLETED", "CANCELLED"].includes(parent.status)) return "Parent sudah ditutup.";
  const childId = crypto.randomUUID();
  const title = instruction.replace(/\s+/g, " ").slice(0, 90);
  await env.DB.prepare("INSERT INTO tasks (id, workspace, title, instruction, owner_chat_id) VALUES (?, ?, ?, ?, ?)").bind(childId, parent.workspace, title, instruction, String(chatId)).run();
  await env.DB.prepare("INSERT INTO task_dependencies (id, owner_chat_id, parent_task_id, child_task_id) VALUES (?, ?, ?, ?)").bind(crypto.randomUUID(), String(chatId), parent.id, childId).run();
  await env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'SUBTASK_CREATED', 'OWNER', ?)").bind(crypto.randomUUID(), parent.id, "child=" + childId).run();
  return "Subtask dibuat. Parent: " + parent.id.slice(0,8) + ". Child: " + childId.slice(0,8) + ". Dispatch dengan /dispatch " + childId.slice(0,8) + ".";
}

export async function listSubtasks(env, chatId, short) {
  const rows = await env.DB.prepare("SELECT p.id AS parent_id, p.status AS parent_status, c.id AS child_id, c.title, c.status FROM task_dependencies d JOIN tasks p ON p.id = d.parent_task_id JOIN tasks c ON c.id = d.child_task_id WHERE d.owner_chat_id = ? AND p.id LIKE ? ORDER BY d.created_at ASC LIMIT 30").bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tidak ada subtask.";
  return "SUBTASKS " + rows.results[0].parent_id.slice(0,8) + " · Parent " + rows.results[0].parent_status + "\n\n" + rows.results.map((x,i)=>(i+1)+". ["+x.child_id.slice(0,8)+"] "+x.status+"\n"+x.title).join("\n\n");
}
