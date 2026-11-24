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
    "/task <instruksi> - Catat tugas (prototype)",
    "/prb <instruksi> - Workspace PRB",
    "/nara <instruksi> - Workspace Nara Quiet",
    "/report - Laporan status",
    "",
    "Tahap ini adalah command center awal. Task belum disimpan atau dijalankan oleh AI."
  ].join("\n");
}

async function handleMessage(update, env) {
  const message = update.message;
  if (!message?.chat?.id) return;
  const chatId = message.chat.id;
  const text = textOf(update).trim();
  if (!text) return;

  // Optional owner-only protection. Configure OWNER_CHAT_ID as a Worker secret/variable.
  if (env.OWNER_CHAT_ID && String(chatId) !== String(env.OWNER_CHAT_ID)) {
    await telegram(env, "sendMessage", { chat_id: chatId, text: "⛔ Bot ini hanya untuk Owner." });
    return;
  }

  const command = text.split(/\s+/)[0].split("@")[0].toLowerCase();
  const args = text.slice(command.length).trim();

  let reply;
  switch (command) {
    case "/start":
      reply = "HQ online. Telegram terhubung ke AI Operations HQ.\n\n" + helpText();
      break;
    case "/help":
      reply = helpText();
      break;
    case "/status":
      reply = "🟢 AI Operations HQ\n\nTelegram Gateway: ONLINE\nBackend: ONLINE\nTask Engine: PROTOTYPE\nAI execution: BELUM AKTIF\nStorage: BELUM TERHUBUNG";
      break;
    case "/task":
      reply = args ? "📥 Instruksi diterima (prototype).\n\n" + args + "\n\nBelum disimpan atau dieksekusi. Task engine akan ditambahkan pada tahap berikutnya." : "Format: /task <instruksi>";
      break;
    case "/prb":
      reply = args ? "🏢 PRB AI COMPANY\nInstruksi diterima (prototype):\n" + args + "\n\nBelum dieksekusi." : "Format: /prb <instruksi>";
      break;
    case "/nara":
      reply = args ? "🎬 NARA QUIET STUDIO\nInstruksi diterima (prototype):\n" + args + "\n\nBelum dieksekusi." : "Format: /nara <instruksi>";
      break;
    case "/report":
      reply = "📊 HQ REPORT\n\nGateway: ONLINE\nTasks: Belum ada database\nAI Agents: Belum aktif\nWorkspaces: PRB & Nara Quiet terdefinisi";
      break;
    case "/cancel":
      reply = "Tidak ada proses aktif yang perlu dibatalkan.";
      break;
    default:
      reply = "Pesan diterima, tetapi gunakan perintah /help untuk daftar command.";
  }

  await telegram(env, "sendMessage", { chat_id: chatId, text: reply });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") {
      return new Response(JSON.stringify({ service: "AI Operations HQ Telegram Gateway", status: "online" }), {
        headers: { "content-type": "application/json" },
      });
    }
    if (request.method !== "POST" || url.pathname !== "/telegram") {
      return new Response("Not found", { status: 404 });
    }

    const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (!env.WEBHOOK_SECRET || secret !== env.WEBHOOK_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }

    let update;
    try {
      update = await request.json();
      await handleMessage(update, env);
      return new Response("OK");
    } catch (error) {
      console.error("Webhook error:", error);
      return new Response("Internal error", { status: 500 });
    }
  },
};