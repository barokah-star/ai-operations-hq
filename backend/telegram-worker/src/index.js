const API = "https://api.telegram.org";

async function telegram(env, method, payload) {
  const res = await fetch(`${API}/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Telegram API ${method} failed: ${res.status}`);
  return res.json();
}

function textOf(update) {
  return update?.message?.text || update?.message?.caption || "";
}

function helpText() {
  return [
    "🤖 AI OPERATIONS HQ",
    "",
    "Perintah:",
    "/start - Mulai",
    "/help - Bantuan",
    "/status - Status sistem",
    "/task <instruksi> - Buat dan simpan tugas",
    "/tasks - Lihat 10 tugas terbaru",
    "/taskinfo <id> - Detail tugas",
    "/cancel <id> - Batalkan tugas",
    "/prb <instruksi> - Buat tugas workspace PRB",
    "/nara <instruksi> - Buat tugas workspace Nara Quiet",
    "/report - Laporan status",
  ].join("\n");
}

function shortId(uuid) {
  return uuid.slice(0, 8);
}

async function createTask(env, chatId, workspace, instruction) {
  const id = crypto.randomUUID();
  const title = instruction.replace(/\s+/g, " ").slice(0, 90);
  await env.DB.prepare(
    "INSERT INTO tasks (id, workspace, title, instruction, owner_chat_id) VALUES (?, ?, ?, ?, ?)"
  ).bind(id, workspace, title, instruction, String(chatId)).run();
  return id;
}

async function listTasks(env, chatId) {
  const result = await env.DB.prepare(
    "SELECT id, workspace, title, status, priority, created_at FROM tasks WHERE owner_chat_id = ? ORDER BY created_at DESC LIMIT 10"
  ).bind(String(chatId)).all();
  if (!result.results?.length) return "Belum ada tugas tersimpan. Kirim /task <instruksi> untuk membuat tugas.";
  return "📋 10 TUGAS TERBARU\n\n" + result.results.map((t, i) =>
    `${i + 1}. [${shortId(t.id)}] ${t.workspace} · ${t.status}\n${t.title}`
  ).join("\n\n");
}

async function taskInfo(env, chatId, short) {
  const result = await env.DB.prepare(
    "SELECT id, workspace, title, instruction, status, priority, created_at, updated_at FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 1"
  ).bind(String(chatId), `${short}%`).all();
  if (!result.results?.length) return "Tugas tidak ditemukan. Periksa ID dari /tasks.";
  if (result.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas. Gunakan lebih banyak karakter ID.";
  const t = result.results[0];
  return [
    "🧾 DETAIL TUGAS",
    `ID: ${t.id}`,
    `Workspace: ${t.workspace}`,
    `Status: ${t.status}`,
    `Prioritas: ${t.priority}`,
    `Dibuat: ${t.created_at}`,
    "",
    t.instruction,
  ].join("\n");
}

async function cancelTask(env, chatId, short) {
  const result = await env.DB.prepare(
    "UPDATE tasks SET status = 'CANCELLED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE owner_chat_id = ? AND id LIKE ? AND status IN ('CREATED', 'READY', 'WAITING_INPUT') RETURNING id"
  ).bind(String(chatId), `${short}%`).all();
  if (result.results?.length === 1) return `Tugas ${shortId(result.results[0].id)} berhasil dibatalkan.`;
  if (result.results?.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas. Gunakan lebih banyak karakter ID.";
  return "Tugas tidak ditemukan atau statusnya tidak memungkinkan pembatalan.";
}

async function handleMessage(update, env) {
  const message = update.message;
  if (!message?.chat?.id) return;
  const chatId = message.chat.id;
  const text = textOf(update).trim();
  if (!text) return;

  if (env.OWNER_CHAT_ID && String(chatId) !== String(env.OWNER_CHAT_ID)) {
    await telegram(env, "sendMessage", { chat_id: chatId, text: "⛔ Bot ini hanya untuk Owner." });
    return;
  }

  const command = text.split(/\s+/)[0].split("@")[0].toLowerCase();
  const args = text.slice(text.split(/\s+/)[0].length).trim();
  let reply;

  try {
    switch (command) {
      case "/start":
      case "/help":
        reply = "HQ online. Telegram terhubung ke AI Operations HQ.\n\n" + helpText();
        break;
      case "/status":
        reply = "🟢 AI Operations HQ\n\nTelegram Gateway: ONLINE\nBackend: ONLINE\nDatabase D1: TERHUBUNG\nTask Manager: AKTIF\nAI execution: BELUM AKTIF\nQuality & Recovery: DESAIN";
        break;
      case "/task":
        if (!args) {
          reply = "Format: /task <instruksi>";
          break;
        }
        {
          const id = await createTask(env, chatId, "HQ", args);
          reply = `✅ Tugas berhasil disimpan.\nID: ${id}\nWorkspace: HQ\nStatus: CREATED\n\nGunakan /tasks untuk melihat daftar tugas.`;
        }
        break;
      case "/prb":
      case "/nara":
        if (!args) {
          reply = `Format: ${command} <instruksi>`;
          break;
        }
        {
          const workspace = command === "/prb" ? "PRB" : "NARA";
          const id = await createTask(env, chatId, workspace, args);
          reply = `✅ Tugas berhasil disimpan.\nID: ${id}\nWorkspace: ${workspace}\nStatus: CREATED`;
        }
        break;
      case "/tasks":
        reply = await listTasks(env, chatId);
        break;
      case "/taskinfo":
        reply = args ? await taskInfo(env, chatId, args.split(/\s+/)[0]) : "Format: /taskinfo <id>";
        break;
      case "/cancel":
        reply = args ? await cancelTask(env, chatId, args.split(/\s+/)[0]) : "Format: /cancel <id>";
        break;
      case "/report":
        {
          const result = await env.DB.prepare(
            "SELECT status, COUNT(*) AS total FROM tasks WHERE owner_chat_id = ? GROUP BY status"
          ).bind(String(chatId)).all();
          const lines = result.results?.map(x => `${x.status}: ${x.total}`) || [];
          reply = "📊 HQ REPORT\n\n" + (lines.length ? lines.join("\n") : "Belum ada tugas.") + "\n\nAI Agents: belum aktif";
        }
        break;
      default:
        reply = "Perintah tidak dikenal. Gunakan /help.";
    }
  } catch (error) {
    console.error("Task command failed:", error);
    reply = "⚠️ Perintah gagal diproses. Data tidak dikonfirmasi tersimpan. Coba lagi atau hubungi Owner.";
  }

  await telegram(env, "sendMessage", { chat_id: chatId, text: reply });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") {
      return new Response(JSON.stringify({
        service: "AI Operations HQ Telegram Gateway",
        status: "online",
        database: env.DB ? "connected" : "not_configured"
      }), { headers: { "content-type": "application/json" } });
    }
    if (request.method !== "POST" || url.pathname !== "/telegram") {
      return new Response("Not found", { status: 404 });
    }

    const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (!env.WEBHOOK_SECRET || secret !== env.WEBHOOK_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }

    try {
      const update = await request.json();
      await handleMessage(update, env);
      return new Response("OK");
    } catch (error) {
      console.error("Webhook error:", error);
      return new Response("Internal error", { status: 500 });
    }
  },
};
