import { handlePrbApi } from "./prb-api.js";
import { createSubtask, listSubtasks } from "./task-dependencies.js";
import { executeOwnerReadTool, listOwnerToolRuns } from "./tool-registry.js";
import { rememberAgent, listAgentMemory, archiveAgentMemory, getAgentMemoryContext } from "./agent-memory.js";
import { githubDraftStatus, createGithubDraft } from "./github-drafts.js";
import { getProductionSystemPrompt, getProductionPackageLabel } from "./content-production.js";
import { createProductionWorkflow, formatPreviousStageContext, isProductionStageUnlocked } from "./production-workflow.js";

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

const PROVIDER_CATALOG = [
  {
    id: "openai",
    label: "OpenAI",
    apiMode: "responses",
    endpoint: "https://api.openai.com/v1/responses",
    notes: "Provider utama pilihan Owner. API berbayar; belum diaktifkan.",
  },
  {
    id: "gemini-compatible",
    label: "Google Gemini",
    apiMode: "chat_completions",
    endpoint: "Custom endpoint required",
    notes: "Gunakan hanya endpoint/model yang dokumentasinya mendukung format kompatibel. Free tier bergantung model, wilayah, dan kuota.",
  },
  {
    id: "groq-compatible",
    label: "Groq",
    apiMode: "chat_completions",
    endpoint: "Custom endpoint required",
    notes: "OpenAI-compatible untuk model yang didukung. Free tier memiliki batas dan dapat berubah.",
  },
  {
    id: "cloudflare-workers-ai",
    label: "Cloudflare Workers AI",
    apiMode: "Native Workers AI binding",
    endpoint: "env.AI.run(model, input)",
    notes: "Adapter native tersedia; inference tetap OFF sampai mode cloudflare_free diaktifkan setelah plan dan billing diperiksa.",
  },
  {
    id: "local-openai-compatible",
    label: "Local model (contoh Ollama)",
    apiMode: "chat_completions",
    endpoint: "Custom reachable endpoint required",
    notes: "Tidak membayar token API provider, tetapi memerlukan perangkat/komputasi sendiri dan endpoint yang dapat dijangkau Worker.",
  },
];

function providerCatalogText() {
  return "🧭 AI PROVIDER REGISTRY\n\n" + PROVIDER_CATALOG.map((p, i) =>
    `${i + 1}. ${p.label} [${p.id}]\n   Format: ${p.apiMode}\n   Endpoint: ${p.endpoint}\n   ${p.notes}`
  ).join("\n\n") + "\n\nCatatan: katalog ini adalah peta integrasi, bukan konfirmasi bahwa layanan sedang gratis atau sudah aktif. Periksa kuota dan ketentuan resmi sebelum mengaktifkan provider.";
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
    "/work <instruksi> - Buat, arahkan, dan jalankan tugas HQ jika AI aktif",
    "/workprb <instruksi> - Buat workflow produksi PRB bertahap",
    "/worknara <instruksi> - Buat workflow produksi Nara Quiet bertahap",
    "/productionstatus <workflow-id> - Lihat seluruh tahap workflow produksi",
    "/workstatus - Status kesiapan mesin AI",
    "/remember <scope> <judul | informasi> - Simpan memori agent",
    "/memories <scope> - Lihat memori agent",
    "/forgetmemory <id> - Arsipkan memori agent",
    "/toolread <task-id> <tool | input> - Jalankan tool baca yang diizinkan",
    "/toolruns <task-id> - Lihat audit pemanggilan tool",
    "/subtask <parent-id> <instruksi> - Buat pekerjaan turunan",
    "/subtasks <parent-id> - Lihat pekerjaan turunan",
    "/hqreport - Ringkasan operasional HQ",
    "/revisions <task-id> - Lihat riwayat revisi",
    "/retry <task-id> - Retry eksplisit maksimal 3 kali",
    "/retrylog <task-id> - Riwayat retry task",
    "/criteria <id> <kriteria1 | kriteria2> - Tetapkan kriteria penerimaan",
    "/review <id> - Jalankan pemeriksaan QC dasar",
    "/approve <id> - Setujui tugas setelah pemeriksaan Owner",
    "/reject <id> <alasan> - Kembalikan tugas untuk revisi",
    "/diagnose <id> - Analisis penyebab kegagalan terakhir",
    "/repairplan <id> <diagnosis | tindakan> - Catat usulan perbaikan (maks. 3)",
    "/repairlog <id> - Lihat riwayat usulan perbaikan",
    "/verify <id> - Periksa bukti setelah perbaikan",
    "/verifylog <id> - Lihat riwayat verifikasi",
    "/tasks - Lihat 10 tugas terbaru",
    "/agents - Lihat daftar AI Agent terdaftar",
    "/dispatch <id> - Tugaskan pekerjaan ke Agent yang sesuai",
    "/execute <id> - Jalankan tugas oleh Agent (butuh API AI)",
    "/provider - Lihat konfigurasi provider AI (tanpa membuka secret)",
    "/providers - Lihat katalog provider dan format integrasi",
    "/cost - Laporan penggunaan AI",
    "/budget - Status batas biaya AI",
    "/taskresult <id> - Lihat hasil eksekusi terakhir",
    "/deliver <id> <judul | isi> - Simpan hasil kerja sebagai artefak draft",
    "/artifacts <id> - Lihat artefak tugas",
    "/artifactget <id> <artifact_id> - Ambil isi artefak",
    "/ghstatus - Status GitHub Draft Writer",
    "/ghdraft <id> <path | judul | isi> - Buat draft Pull Request",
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

async function retryTask(env, chatId, short) {
  const rows = await env.DB.prepare("SELECT id, status, assigned_agent_id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID tugas ambigu.";
  const task = rows.results[0];
  if (!["FAILED", "REVISION"].includes(task.status)) return "Retry hanya tersedia untuk task FAILED atau REVISION.";
  if (!task.assigned_agent_id) return "Task belum memiliki agent. Jalankan /dispatch terlebih dahulu.";
  const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM task_retry_attempts WHERE task_id = ?").bind(task.id).first();
  const attempt = Number(total?.n || 0) + 1;
  if (attempt > 3) return "Batas 3 retry eksplisit tercapai. Perlu diagnosis dan keputusan Owner sebelum langkah berikutnya.";
  const prior = await env.DB.prepare("SELECT id FROM task_runs WHERE task_id = ? ORDER BY started_at DESC LIMIT 1").bind(task.id).first();
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO task_retry_attempts (id, task_id, owner_chat_id, attempt_number, prior_run_id, reason) VALUES (?, ?, ?, ?, ?, ?)").bind(id, task.id, String(chatId), attempt, prior?.id || null, "Owner meminta retry eksplisit").run();
  await env.DB.prepare("UPDATE tasks SET status = 'READY', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND owner_chat_id = ?").bind(task.id, String(chatId)).run();
  await env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'OWNER_RETRY_REQUESTED', 'OWNER', ?)").bind(crypto.randomUUID(), task.id, "attempt=" + attempt + "; retry=" + id).run();
  const result = await executeTask(env, chatId, task.id.slice(0,8));
  const latest = await env.DB.prepare("SELECT id, status FROM task_runs WHERE task_id = ? ORDER BY started_at DESC LIMIT 1").bind(task.id).first();
  if (latest?.id && latest.id !== prior?.id && latest.status === "SUCCEEDED") {
    await env.DB.prepare("UPDATE task_retry_attempts SET status = 'SUCCEEDED' WHERE id = ?").bind(id).run();
  } else if (latest?.id && latest.id !== prior?.id && latest.status === "FAILED") {
    await env.DB.prepare("UPDATE task_retry_attempts SET status = 'FAILED' WHERE id = ?").bind(id).run();
  } else {
    await env.DB.prepare("UPDATE task_retry_attempts SET status = 'BLOCKED' WHERE id = ?").bind(id).run();
    await env.DB.prepare("UPDATE tasks SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND owner_chat_id = ?").bind(task.status, task.id, String(chatId)).run();
  }
  return "RETRY " + attempt + "/3\n" + result;
}

async function retryHistory(env, chatId, short) {
  const tasks = await env.DB.prepare("SELECT id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!tasks.results?.length) return "Tugas tidak ditemukan.";
  if (tasks.results.length > 1) return "ID tugas ambigu.";
  const rows = await env.DB.prepare("SELECT attempt_number, reason, status, created_at FROM task_retry_attempts WHERE task_id = ? AND owner_chat_id = ? ORDER BY attempt_number DESC LIMIT 10").bind(tasks.results[0].id, String(chatId)).all();
  if (!rows.results?.length) return "Belum ada riwayat retry.";
  return "RETRY HISTORY " + tasks.results[0].id.slice(0,8) + "\n\n" + rows.results.map(x => "#" + x.attempt_number + "/3 · " + x.status + "\n" + x.reason + "\n" + x.created_at).join("\n\n");
}

async function revisionHistory(env, chatId, short) {
  const tasks = await env.DB.prepare("SELECT id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!tasks.results?.length) return "Tugas tidak ditemukan.";
  if (tasks.results.length > 1) return "ID tugas ambigu.";
  const task = tasks.results[0];
  const rows = await env.DB.prepare("SELECT revision_number, reason, status, created_at, resolved_at FROM task_revision_requests WHERE task_id = ? AND owner_chat_id = ? ORDER BY revision_number DESC LIMIT 10").bind(task.id, String(chatId)).all();
  if (!rows.results?.length) return "Belum ada riwayat revisi untuk task ini.";
  return "RIWAYAT REVISI " + task.id.slice(0,8) + "\n\n" + rows.results.map(x => "#" + x.revision_number + " · " + x.status + "\nAlasan: " + x.reason + "\nDibuat: " + x.created_at + (x.resolved_at ? "\nSelesai: " + x.resolved_at : "")).join("\n\n");
}

async function hqReport(env, chatId) {
  const owner = String(chatId);
  const totals = await env.DB.prepare("SELECT workspace, status, COUNT(*) AS count FROM tasks WHERE owner_chat_id = ? GROUP BY workspace, status ORDER BY workspace, status").bind(owner).all();
  const recent = await env.DB.prepare("SELECT id, workspace, title, status, updated_at FROM tasks WHERE owner_chat_id = ? ORDER BY updated_at DESC LIMIT 5").bind(owner).all();
  const runs = await env.DB.prepare("SELECT status, COUNT(*) AS count FROM task_runs r JOIN tasks t ON t.id = r.task_id WHERE t.owner_chat_id = ? GROUP BY status").bind(owner).all();
  const count = (arr, key) => (arr || []).reduce((n, x) => n + (x[key] || 0), 0);
  const taskTotal = count(totals.results, "count");
  const runTotal = count(runs.results, "count");
  const lines = ["AI OPERATIONS HQ · OWNER REPORT", "Total task: " + taskTotal, "Total execution run: " + runTotal, "", "WORKSPACE / STATUS"];
  for (const row of (totals.results || [])) lines.push(row.workspace + " · " + row.status + ": " + row.count);
  lines.push("", "5 AKTIVITAS TERBARU");
  if (!recent.results?.length) lines.push("Belum ada aktivitas.");
  else for (const row of recent.results) lines.push("[" + row.id.slice(0,8) + "] " + row.workspace + " · " + row.status + "\n" + row.title.slice(0,90));
  lines.push("", "Catatan: laporan ini menghitung task dan run milik Owner Telegram ini saja.");
  return lines.join("\n");
}

async function listTasks(env, chatId) {
  const result = await env.DB.prepare(
    "SELECT t.id, t.workspace, t.title, t.status, t.priority, t.created_at, a.name AS agent_name FROM tasks t LEFT JOIN agents a ON a.id = t.assigned_agent_id WHERE t.owner_chat_id = ? ORDER BY t.created_at DESC LIMIT 10"
  ).bind(String(chatId)).all();
  if (!result.results?.length) return "Belum ada tugas tersimpan. Kirim /task <instruksi> untuk membuat tugas.";
  return "📋 10 TUGAS TERBARU\n\n" + result.results.map((t, i) =>
    `${i + 1}. [${shortId(t.id)}] ${t.workspace} · ${t.status}${t.agent_name ? ` · ${t.agent_name}` : ""}\n${t.title}`
  ).join("\n\n");
}

async function productionStatus(env, chatId, short) {
  const roots = await env.DB.prepare(
    "SELECT id, workspace, title, status FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2"
  ).bind(String(chatId), short + "%").all();
  if (!roots.results?.length) return "Workflow tidak ditemukan.";
  if (roots.results.length > 1) return "ID workflow ambigu. Gunakan lebih banyak karakter.";
  const root = roots.results[0];
  const rows = await env.DB.prepare(
    "WITH RECURSIVE workflow_tasks(id, depth) AS (" +
    " SELECT child_task_id, 1 FROM task_dependencies WHERE parent_task_id = ? AND owner_chat_id = ?" +
    " UNION ALL" +
    " SELECT d.child_task_id, wt.depth + 1 FROM task_dependencies d JOIN workflow_tasks wt ON d.parent_task_id = wt.id WHERE d.owner_chat_id = ?" +
    ") " +
    "SELECT t.id, t.title, t.status, a.name AS agent_name, " +
    "(SELECT ar.title FROM task_artifacts ar WHERE ar.task_id = t.id ORDER BY ar.created_at DESC LIMIT 1) AS artifact_title " +
    "FROM workflow_tasks wt JOIN tasks t ON t.id = wt.id LEFT JOIN agents a ON a.id = t.assigned_agent_id ORDER BY wt.depth"
  ).bind(root.id, String(chatId), String(chatId)).all();
  if (!rows.results?.length) return "Workflow " + root.id.slice(0,8) + " belum memiliki tahap produksi.";
  const lines = rows.results.map((task, index) =>
    (index + 1) + ". [" + task.id.slice(0,8) + "] " + task.title +
    "\n   Status: " + task.status + " · Agent: " + (task.agent_name || "Belum ditugaskan") +
    (task.artifact_title ? "\n   Artefak: " + task.artifact_title : "")
  );
  const completed = rows.results.filter(x => x.status === "COMPLETED").length;
  return "🏭 PRODUCTION STATUS\nWorkspace: " + root.workspace +
    "\nWorkflow: " + root.id.slice(0,8) +
    "\nProgress: " + completed + "/" + rows.results.length + " tahap disetujui\n\n" +
    lines.join("\n\n");
}

async function taskInfo(env, chatId, short) {
  const result = await env.DB.prepare(
    "SELECT t.id, t.workspace, t.title, t.instruction, t.status, t.priority, t.created_at, t.updated_at, a.name AS agent_name, (SELECT result FROM task_runs WHERE task_id = t.id ORDER BY started_at DESC LIMIT 1) AS latest_result FROM tasks t LEFT JOIN agents a ON a.id = t.assigned_agent_id WHERE t.owner_chat_id = ? AND t.id LIKE ? LIMIT 1"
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
    `Agent: ${t.agent_name || "Belum ditugaskan"}`,
    `Dibuat: ${t.created_at}`,
    "",
    t.instruction,
  ].join("\n");
}

async function setTaskCriteria(env, chatId, input) {
  const parts = input.split(/\s+/);
  const short = parts.shift();
  const raw = parts.join(" ").trim();
  if (!short || !raw) return "Format: /criteria <id> <kriteria1 | kriteria2>";
  const criteria = raw.split("|").map(x => x.trim()).filter(Boolean);
  if (!criteria.length || criteria.length > 8 || criteria.some(x => x.length > 300)) {
    return "Kriteria harus 1-8 butir, masing-masing maksimal 300 karakter. Pisahkan dengan tanda |.";
  }
  const matches = await env.DB.prepare(
    "SELECT id, status FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2"
  ).bind(String(chatId), `${short}%`).all();
  if (!matches.results?.length) return "Tugas tidak ditemukan.";
  if (matches.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const task = matches.results[0];
  if (["CANCELLED"].includes(task.status)) return "Kriteria tidak bisa diubah untuk tugas yang dibatalkan.";
  await env.DB.prepare(
    "UPDATE tasks SET acceptance_criteria = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
  ).bind(JSON.stringify(criteria), task.id).run();
  await env.DB.prepare(
    "INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'ACCEPTANCE_CRITERIA_SET', 'OWNER', ?)"
  ).bind(crypto.randomUUID(), task.id, JSON.stringify(criteria)).run();
  return `📌 Kriteria penerimaan disimpan untuk tugas ${shortId(task.id)}:\n` + criteria.map((x,i)=>`${i+1}. ${x}`).join("\n") + "\n\nJalankan /review <id> setelah hasil tugas tersedia.";
}

async function reviewTask(env, chatId, short) {
  const matches = await env.DB.prepare(
    "SELECT id, workspace, title, acceptance_criteria FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2"
  ).bind(String(chatId), `${short}%`).all();
  if (!matches.results?.length) return "Tugas tidak ditemukan.";
  if (matches.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const task = matches.results[0];
  let criteria = [];
  try { criteria = task.acceptance_criteria ? JSON.parse(task.acceptance_criteria) : []; } catch {}
  const run = await env.DB.prepare(
    "SELECT id, status, result FROM task_runs WHERE task_id = ? ORDER BY started_at DESC LIMIT 1"
  ).bind(task.id).first();
  let outcome = "NEEDS_OWNER_REVIEW";
  const evidence = [];
  if (!criteria.length) {
    outcome = "BLOCKED";
    evidence.push("Belum ada acceptance criteria. Tetapkan dengan /criteria.");
  }
  if (!run || run.status !== "SUCCEEDED" || !run.result?.trim()) {
    outcome = "BLOCKED";
    evidence.push("Belum ada hasil eksekusi sukses yang dapat diperiksa.");
  }
  if (criteria.length && run?.status === "SUCCEEDED" && run.result?.trim()) {
    evidence.push("Kriteria penerimaan tersedia (" + criteria.length + " butir).");
    evidence.push("Hasil eksekusi sukses dan tidak kosong.");
    const artifacts = await env.DB.prepare("SELECT id, title, content, content_sha256 FROM task_artifacts WHERE task_id = ? ORDER BY created_at DESC LIMIT 20").bind(task.id).all();
    let integrityFailures = 0;
    for (const artifact of (artifacts.results || [])) {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(artifact.content));
      const actual = [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
      if (actual !== artifact.content_sha256) integrityFailures++;
    }
    if ((artifacts.results || []).length) evidence.push("Integritas SHA-256 diperiksa: " + artifacts.results.length + " artefak; gagal: " + integrityFailures + ".");
    else evidence.push("Belum ada artefak tersimpan; hasil tetap tersedia pada task run.");
    if (integrityFailures) {
      outcome = "BLOCKED";
      evidence.push("QC diblokir karena hash artefak tidak cocok.");
    } else evidence.push("Pemeriksaan semantik belum otomatis tersedia; Owner perlu mencocokkan hasil dengan setiap kriteria.");
  }
  const reviewId = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO task_reviews (id, task_id, run_id, outcome, review_method, criteria_snapshot, evidence, reviewer) VALUES (?, ?, ?, ?, 'DETERMINISTIC_BASELINE', ?, ?, 'SYSTEM')"
  ).bind(reviewId, task.id, run?.id || null, outcome, JSON.stringify(criteria), evidence.join("\n")).run();
  await env.DB.prepare(
    "INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'QC_REVIEW_RECORDED', 'SYSTEM', ?)"
  ).bind(crypto.randomUUID(), task.id, `review=${reviewId}; outcome=${outcome}`).run();
  return `🔎 QC REVIEW ${shortId(task.id)}\nOutcome: ${outcome}\nMetode: deterministic baseline\n\n` +
    (criteria.length ? "KRITERIA:\n" + criteria.map((x,i)=>`${i+1}. ${x}`).join("\n") + "\n\n" : "") +
    "BUKTI:\n" + evidence.map(x=>"• "+x).join("\n") +
    (outcome === "NEEDS_OWNER_REVIEW" ? "\n\nBelum PASS. Owner harus memeriksa hasil terhadap kriteria." : "");
}

async function approveTask(env, chatId, short) {
  const rows = await env.DB.prepare("SELECT id, status FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const task = rows.results[0];
  if (task.status !== "WAITING_INPUT") return "Tugas tidak sedang menunggu persetujuan Owner.";
  const productionStage = await env.DB.prepare(
    "SELECT id FROM task_events WHERE task_id = ? AND event_type = 'PRODUCTION_STAGE_CREATED' LIMIT 1"
  ).bind(task.id).first();
  if (!productionStage) {
    const pendingChildren = await env.DB.prepare("SELECT COUNT(*) AS count FROM task_dependencies d JOIN tasks c ON c.id = d.child_task_id WHERE d.owner_chat_id = ? AND d.parent_task_id = ? AND c.status <> 'COMPLETED'").bind(String(chatId), task.id).first();
    if (Number(pendingChildren?.count || 0) > 0) return "Persetujuan parent diblokir: masih ada " + pendingChildren.count + " subtask belum COMPLETED. Lihat /subtasks " + task.id.slice(0,8) + ".";
  }

  const latestRun = await env.DB.prepare("SELECT id, status, result FROM task_runs WHERE task_id = ? ORDER BY started_at DESC LIMIT 1").bind(task.id).first();
  const review = await env.DB.prepare("SELECT id, run_id, outcome FROM task_reviews WHERE task_id = ? ORDER BY created_at DESC LIMIT 1").bind(task.id).first();
  if (!latestRun || latestRun.status !== "SUCCEEDED" || !latestRun.result?.trim()) return "Persetujuan ditolak. Belum ada eksekusi sukses terbaru yang dapat disetujui.";
  if (!review || review.outcome !== "NEEDS_OWNER_REVIEW" || review.run_id !== latestRun.id) return "Persetujuan ditolak. Hasil terbaru belum memiliki QC review yang sesuai. Jalankan /review kembali.";
  const updated = await env.DB.prepare("UPDATE tasks SET status = 'COMPLETED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND owner_chat_id = ? AND status = 'WAITING_INPUT' RETURNING id").bind(task.id, String(chatId)).all();
  if (updated.results?.length !== 1) return "Persetujuan gagal: status task berubah. Periksa /taskinfo sebelum mencoba lagi.";
  await env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'OWNER_APPROVED', 'OWNER', ?)").bind(crypto.randomUUID(), task.id, "review=" + review.id).run();
  return "✅ Tugas " + shortId(task.id) + " disetujui Owner dan ditandai COMPLETED. Ini keputusan Owner, bukan klaim QC otomatis PASS.";
}

async function rejectTask(env, chatId, input) {
  const parts = input.trim().split(/\s+/); const short = parts.shift(); const reason = parts.join(" ").trim();
  if (!short || !reason) return "Format: /reject <id> <alasan revisi>";
  const rows = await env.DB.prepare("SELECT id, status FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const task = rows.results[0];
  if (task.status !== "WAITING_INPUT") return "Tugas tidak sedang menunggu pemeriksaan Owner.";
  const priorRun = await env.DB.prepare("SELECT id FROM task_runs WHERE task_id = ? ORDER BY started_at DESC LIMIT 1").bind(task.id).first();
  const revisionCount = await env.DB.prepare("SELECT COALESCE(MAX(revision_number), 0) AS n FROM task_revision_requests WHERE task_id = ?").bind(task.id).first();
  const revisionNumber = Number(revisionCount?.n || 0) + 1;
  const revisionId = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO task_revision_requests (id, task_id, owner_chat_id, prior_run_id, reason, revision_number) VALUES (?, ?, ?, ?, ?, ?)").bind(revisionId, task.id, String(chatId), priorRun?.id || null, reason.slice(0, 1000), revisionNumber).run();
  await env.DB.prepare("UPDATE tasks SET status = 'REVISION', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status = 'WAITING_INPUT'").bind(task.id).run();
  await env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'OWNER_REVISION_REQUESTED', 'OWNER', ?)").bind(crypto.randomUUID(), task.id, "revision=" + revisionNumber + "; id=" + revisionId + "; " + reason.slice(0, 1000)).run();
  return "📝 Tugas " + shortId(task.id) + " dikembalikan untuk revisi #" + revisionNumber + ".\nRevision ID: " + revisionId.slice(0,8) + "\nAlasan: " + reason.slice(0, 1000);
}

function classifyExecutionError(message) {
  const value = String(message || "").toLowerCase();
  if (/aborterror|timed out|timeout|deadline|\baborted\b/.test(value)) {
    return { category: "TOOL_OR_NETWORK_FAILURE", cause: "Permintaan ke provider melewati batas waktu atau koneksi terputus.", confidence: "MEDIUM", next: "Periksa koneksi, status provider, dan durasi respons. Ulangi hanya setelah penyebab sementara dipastikan." };
  }
  if (/http 401|http 403|unauthorized|forbidden|invalid api key|authentication|permission denied/.test(value)) {
    return { category: "INTEGRATION_CONFIGURATION_FAILURE", cause: "Provider menolak autentikasi atau izin akses.", confidence: "HIGH", next: "Periksa konfigurasi kredensial dan hak akses melalui pengaturan secret. Jangan menaruh secret di chat atau log." };
  }
  if (/http 429|rate limit|quota|too many requests|insufficient_quota/.test(value)) {
    return { category: "PROVIDER_LIMIT_OR_QUOTA", cause: "Provider membatasi permintaan atau kuota akun tidak mencukupi.", confidence: "HIGH", next: "Periksa kuota, batas laju, dan status billing provider sebelum mencoba lagi." };
  }
  if (/http 400|invalid_request|unsupported.*format|model.*not found|unknown model/.test(value)) {
    return { category: "REQUEST_OR_MODEL_CONFIGURATION", cause: "Parameter permintaan, model, atau format API kemungkinan tidak sesuai.", confidence: "MEDIUM", next: "Validasi nama model, API mode, endpoint, dan bentuk payload terhadap dokumentasi provider." };
  }
  if (/http 5\d\d|internal server error|service unavailable|bad gateway/.test(value)) {
    return { category: "EXTERNAL_SERVICE_FAILURE", cause: "Layanan provider mengembalikan kesalahan sisi server.", confidence: "MEDIUM", next: "Periksa status layanan provider dan tunggu pemulihan sebelum retry." };
  }
  if (/no text result|unsupported response format|returned no text/.test(value)) {
    return { category: "OUTPUT_OR_RESPONSE_FORMAT", cause: "Respons provider tidak berisi teks dalam format yang dikenali adapter.", confidence: "MEDIUM", next: "Periksa bentuk respons model dan kompatibilitas adapter sebelum mengubah prompt." };
  }
  if (/not configured|belum dikonfigurasi|missing/.test(value)) {
    return { category: "MISSING_CONFIGURATION_OR_INPUT", cause: "Konfigurasi atau input yang dibutuhkan belum tersedia.", confidence: "MEDIUM", next: "Lengkapi konfigurasi yang hilang tanpa membuka secret di percakapan." };
  }
  return { category: "UNCLASSIFIED", cause: "Bukti yang tersimpan belum cukup untuk menentukan akar masalah secara andal.", confidence: "LOW", next: "Periksa log lengkap yang aman, konfigurasi, dan status layanan. Jangan menebak penyebab." };
}

async function diagnoseTask(env, chatId, short) {
  const rows = await env.DB.prepare("SELECT id, status FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const task = rows.results[0];
  const run = await env.DB.prepare("SELECT id, status, error_message, started_at FROM task_runs WHERE task_id = ? ORDER BY started_at DESC LIMIT 1").bind(task.id).first();
  if (!run) return "Belum ada riwayat eksekusi untuk dianalisis.";
  if (run.status !== "FAILED" || !run.error_message) return "Eksekusi terakhir tidak berstatus FAILED atau tidak memiliki pesan error. Diagnosis tidak dibuat.";
  const diagnosis = classifyExecutionError(run.error_message);
  const incidentId = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO task_incidents (id, task_id, run_id, category, suspected_cause, confidence, evidence, recommended_action) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(incidentId, task.id, run.id, diagnosis.category, diagnosis.cause, diagnosis.confidence, run.error_message.slice(0, 900), diagnosis.next).run();
  await env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'ERROR_DIAGNOSED', 'SYSTEM', ?)").bind(crypto.randomUUID(), task.id, "incident=" + incidentId + "; category=" + diagnosis.category + "; confidence=" + diagnosis.confidence).run();
  return `🩺 ERROR ANALYSIS ${shortId(task.id)}\nKategori: ${diagnosis.category}\nKeyakinan: ${diagnosis.confidence}\nDugaan penyebab: ${diagnosis.cause}\n\nBukti tersimpan:\n${run.error_message.slice(0, 700)}\n\nLangkah berikutnya:\n${diagnosis.next}\n\nCatatan: ini klasifikasi berbasis pola error, bukan root-cause analysis AI dan belum menjalankan perbaikan.`;
}


async function createRepairPlan(env, chatId, input) {
  const parts = input.trim().split(/\s+/);
  const short = parts.shift();
  const detail = parts.join(" ").trim();
  if (!short || !detail.includes("|")) return "Format: /repairplan <id> <diagnosis | tindakan perbaikan>";
  const [diagnosis, action] = detail.split("|").map(x => x.trim());
  if (!diagnosis || !action || diagnosis.length > 500 || action.length > 700) return "Diagnosis dan tindakan wajib diisi, maksimal 500 dan 700 karakter.";
  const rows = await env.DB.prepare("SELECT id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const taskId = rows.results[0].id;
  const incident = await env.DB.prepare("SELECT id, category, suspected_cause, recommended_action FROM task_incidents WHERE task_id = ? ORDER BY created_at DESC LIMIT 1").bind(taskId).first();
  if (!incident) return "Belum ada diagnosis tersimpan. Jalankan /diagnose <id> terlebih dahulu.";
  const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM task_repair_attempts WHERE task_id = ?").bind(taskId).first();
  const attempt = Number(count?.total || 0) + 1;
  if (attempt > 3) return "Batas maksimal 3 usulan/perjalanan perbaikan untuk tugas ini sudah tercapai. Eskalasi ke Owner diperlukan.";
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO task_repair_attempts (id, task_id, incident_id, attempt_number, diagnosis, proposed_action, status) VALUES (?, ?, ?, ?, ?, ?, 'PROPOSED')").bind(id, taskId, incident.id, attempt, diagnosis, action).run();
  await env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'REPAIR_PROPOSED', 'SYSTEM', ?)").bind(crypto.randomUUID(), taskId, "attempt=" + attempt + "; incident=" + incident.id).run();
  return `🛠️ USULAN PERBAIKAN ${shortId(taskId)}\nPercobaan: ${attempt}/3\nDiagnosis: ${diagnosis}\nTindakan: ${action}\nStatus: PROPOSED\n\nBelum ada perubahan yang dijalankan. Ini hanya pencatatan rencana; eksekusi perbaikan dan verifikasi otomatis belum tersedia.`;
}

async function repairLog(env, chatId, short) {
  const rows = await env.DB.prepare("SELECT id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const attempts = await env.DB.prepare("SELECT attempt_number, diagnosis, proposed_action, status, verification_evidence, created_at FROM task_repair_attempts WHERE task_id = ? ORDER BY attempt_number").bind(rows.results[0].id).all();
  if (!attempts.results?.length) return "Belum ada usulan perbaikan untuk tugas ini.";
  return "🧰 REPAIR LOG " + shortId(rows.results[0].id) + "\n\n" + attempts.results.map(x => `Percobaan ${x.attempt_number}/3 · ${x.status}\nDiagnosis: ${x.diagnosis}\nTindakan: ${x.proposed_action}${x.verification_evidence ? "\nVerifikasi: " + x.verification_evidence : ""}`).join("\n\n");
}


async function verifyTask(env, chatId, short) {
  const rows = await env.DB.prepare("SELECT id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const taskId = rows.results[0].id;
  const attempt = await env.DB.prepare("SELECT id, attempt_number, status, updated_at FROM task_repair_attempts WHERE task_id = ? ORDER BY attempt_number DESC LIMIT 1").bind(taskId).first();
  let outcome = "BLOCKED";
  const evidence = [];
  let runId = null;
  if (!attempt) {
    evidence.push("Belum ada catatan usulan perbaikan.");
  } else if (attempt.status !== "APPLIED") {
    evidence.push("Status perbaikan masih " + attempt.status + ". Verifikasi hanya dapat dilakukan setelah tindakan benar-benar diterapkan dan dicatat.");
  } else {
    const run = await env.DB.prepare("SELECT id, status, result, started_at FROM task_runs WHERE task_id = ? ORDER BY started_at DESC LIMIT 1").bind(taskId).first();
    if (!run || run.status !== "SUCCEEDED" || !run.result?.trim()) {
      evidence.push("Belum ada eksekusi sukses dengan hasil tidak kosong setelah perbaikan.");
    } else if (String(run.started_at) <= String(attempt.updated_at)) {
      evidence.push("Eksekusi sukses terakhir tidak lebih baru daripada waktu pencatatan perbaikan.");
    } else {
      runId = run.id;
      outcome = "NEEDS_OWNER_REVIEW";
      evidence.push("Ditemukan eksekusi sukses setelah waktu perbaikan.");
      evidence.push("Hasil eksekusi tidak kosong.");
      evidence.push("Belum ada test adapter deterministik yang membuktikan acceptance criteria; Owner wajib memeriksa hasil.");
    }
  }
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO task_verifications (id, task_id, repair_attempt_id, run_id, outcome, verification_method, evidence) VALUES (?, ?, ?, ?, ?, 'DETERMINISTIC_EVIDENCE_CHECK', ?)").bind(id, taskId, attempt?.id || null, runId, outcome, evidence.join("\n")).run();
  await env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'VERIFICATION_RECORDED', 'SYSTEM', ?)").bind(crypto.randomUUID(), taskId, "verification=" + id + "; outcome=" + outcome).run();
  return "🔬 VERIFICATION " + shortId(taskId) + "\nOutcome: " + outcome + "\nMetode: pemeriksaan bukti deterministik\n\n" + evidence.map(x => "• " + x).join("\n") + (outcome === "NEEDS_OWNER_REVIEW" ? "\n\nBelum PASS. Owner harus menilai hasil terhadap kriteria penerimaan." : "");
}

async function verificationLog(env, chatId, short) {
  const rows = await env.DB.prepare("SELECT id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const logs = await env.DB.prepare("SELECT outcome, verification_method, evidence, created_at FROM task_verifications WHERE task_id = ? ORDER BY created_at DESC LIMIT 10").bind(rows.results[0].id).all();
  if (!logs.results?.length) return "Belum ada riwayat verifikasi.";
  return "🧪 VERIFICATION LOG " + shortId(rows.results[0].id) + "\n\n" + logs.results.map(x => x.outcome + " · " + x.created_at + "\n" + x.evidence).join("\n\n");
}

async function cancelTask(env, chatId, short) {
  const result = await env.DB.prepare(
    "UPDATE tasks SET status = 'CANCELLED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE owner_chat_id = ? AND id LIKE ? AND status IN ('CREATED', 'READY', 'WAITING_INPUT') RETURNING id"
  ).bind(String(chatId), `${short}%`).all();
  if (result.results?.length === 1) return `Tugas ${shortId(result.results[0].id)} berhasil dibatalkan.`;
  if (result.results?.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas. Gunakan lebih banyak karakter ID.";
  return "Tugas tidak ditemukan atau statusnya tidak memungkinkan pembatalan.";
}


async function listAgents(env) {
  const result = await env.DB.prepare(
    "SELECT id, name, role, description, status FROM agents ORDER BY name"
  ).all();
  if (!result.results?.length) return "Belum ada Agent terdaftar.";
  return "🤖 AGENT REGISTRY\n\n" + result.results.map((a) =>
    `• ${a.name} [${a.status}]\n  ID: ${a.id}\n  Peran: ${a.role}\n  ${a.description}`
  ).join("\n\n");
}

function chooseAgent(workspace, instruction) {
  const value = instruction.toLowerCase();
  if (workspace === "PRB") return "prb-operations";
  if (workspace === "NARA") return "nara-creative";
  if (/database|postgres|sql|backend|api|cloudflare|github|server|kode|coding|arsitektur|infrastruktur/.test(value)) {
    return "platform-engineer";
  }
  if (/riset|research|analisis|analisa|bandingkan|validasi|data|informasi/.test(value)) {
    return "research-analyst";
  }
  return "hq-orchestrator";
}

async function dispatchTask(env, chatId, short) {
  const matches = await env.DB.prepare(
    "SELECT id, workspace, instruction, status FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2"
  ).bind(String(chatId), `${short}%`).all();
  if (!matches.results?.length) return "Tugas tidak ditemukan. Gunakan /tasks untuk melihat ID.";
  if (matches.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas. Gunakan lebih banyak karakter ID.";
  const task = matches.results[0];
  if (!["CREATED", "READY", "REVISION"].includes(task.status)) {
    return `Tugas ${shortId(task.id)} berstatus ${task.status} dan tidak bisa didispatch.`;
  }
  const agentId = chooseAgent(task.workspace, task.instruction);
  const agent = await env.DB.prepare(
    "SELECT id, name FROM agents WHERE id = ? AND status = 'ACTIVE'"
  ).bind(agentId).first();
  if (!agent) return "Agent tujuan tidak tersedia atau sedang tidak aktif.";
  await env.DB.prepare(
    "UPDATE tasks SET assigned_agent_id = ?, status = 'READY', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND owner_chat_id = ?"
  ).bind(agent.id, task.id, String(chatId)).run();
  return `📨 Tugas ${shortId(task.id)} diarahkan ke ${agent.name}.\nStatus: READY\n\nCatatan: ini baru penugasan/routing. Agent belum menjalankan pekerjaan secara otomatis.`;
}


async function callAIProvider(env, task) {
  const provider = (env.AI_PROVIDER || "openai").toLowerCase();
  const model = env.AI_MODEL;
  const system = `You are ${task.agent_name}, role: ${task.role}. ${task.description} Work only on the requested task. Be accurate, state assumptions, do not claim to have changed external systems or files. Produce a complete, useful deliverable in the requested language, with clear sections and actionable next steps. You have no external tools in this run.\n\nDeliverable type: ${getProductionPackageLabel(task.workspace)}\n\n${getProductionSystemPrompt(task.workspace)}`;
  let criteria = [];
  try { criteria = task.acceptance_criteria ? JSON.parse(task.acceptance_criteria) : []; } catch {}
  const user = `Workspace: ${task.workspace}
Acceptance criteria:
${criteria.length ? criteria.map((x, i) => (i + 1) + ". " + x).join("\n") : "Not supplied. State assumptions and avoid claiming criteria were met."}

Relevant owner-approved memory:
${task.memory_context || "No stored memory."}

${task.previous_stage_context || "No previous-stage artifact. This is the first stage or no approved artifact was found."}

Task: ${task.instruction}`;

  if (provider === "cloudflare-workers-ai") {
    if (!env.AI || typeof env.AI.run !== "function") throw new Error("Workers AI binding env.AI tidak tersedia.");
    const data = await env.AI.run(model, {
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      max_tokens: 1200,
      temperature: 0.2,
    });
    const result = data?.response || data?.choices?.[0]?.message?.content || data?.result;
    if (typeof result !== "string" || !result.trim()) throw new Error("Workers AI mengembalikan format respons tanpa teks.");
    const usage = data?.usage || {};
    return { result, model, provider, inputTokens: usage.prompt_tokens ?? null, outputTokens: usage.completion_tokens ?? null };
  }

  const mode = (env.AI_API_MODE || (provider === "openai" ? "responses" : "chat_completions")).toLowerCase();
  const apiUrl = env.AI_API_URL || (provider === "openai" ? "https://api.openai.com/v1/responses" : "");
  if (!apiUrl) throw new Error("AI_API_URL belum dikonfigurasi untuk provider ini.");
  const body = mode === "responses"
    ? { model, instructions: system, input: [{ role: "user", content: user }], max_output_tokens: 1200, store: false }
    : { model, messages: [{ role: "system", content: system }, { role: "user", content: user }], max_tokens: 1200, temperature: 0.2 };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  let response;
  try {
    response = await fetch(apiUrl, { method: "POST", headers: { "content-type": "application/json", "authorization": "Bearer " + env.AI_API_KEY }, body: JSON.stringify(body), signal: controller.signal });
  } finally { clearTimeout(timeout); }
  if (!response.ok) throw new Error(`AI provider HTTP ${response.status}: ${(await response.text()).slice(0, 700)}`);
  const data = await response.json();
  const result = mode === "responses"
    ? (data?.output_text || (data?.output || []).flatMap(item => item.content || []).filter(part => part.type === "output_text").map(part => part.text).join("\n"))
    : data?.choices?.[0]?.message?.content;
  if (typeof result !== "string" || !result.trim()) throw new Error("Provider returned no text result or used an unsupported response format.");
  const usage = data.usage || {};
  return { result, model, provider, inputTokens: usage.input_tokens ?? usage.prompt_tokens ?? null, outputTokens: usage.output_tokens ?? usage.completion_tokens ?? null };
}
function getProviderReadiness(env) {
  const provider = (env.AI_PROVIDER || "openai").toLowerCase();
  const mode = (env.AI_EXECUTION_MODE || "disabled").toLowerCase();
  const cloudflare = provider === "cloudflare-workers-ai";
  const knownProvider = ["openai", "gemini-compatible", "groq-compatible", "cloudflare-workers-ai", "local-openai-compatible"].includes(provider);
  const configured = knownProvider && (cloudflare
    ? Boolean(env.AI && typeof env.AI.run === "function" && env.AI_MODEL)
    : Boolean(env.AI_API_KEY && env.AI_MODEL && (provider === "openai" || env.AI_API_URL)));
  const modeAllowed = cloudflare ? mode === "cloudflare_free" : (mode === "free" || mode === "paid");
  return { provider, mode, cloudflare, configured, modeAllowed };
}

async function workEngineStatus(env) {
  const readiness = getProviderReadiness(env);
  const policy = await env.DB.prepare("SELECT paid_execution_enabled, monthly_budget_usd FROM cost_policy WHERE id=1").first();
  const paidAllowed = readiness.mode !== "paid" || Boolean(policy?.paid_execution_enabled && Number(policy?.monthly_budget_usd || 0) > 0);
  const armed = readiness.configured && readiness.modeAllowed && paidAllowed;
  return "AI WORK ENGINE\nProvider: " + readiness.provider + "\nExecution mode: " + readiness.mode + "\nBinding/API ready: " + (readiness.configured ? "YES" : "NO") + "\nMode gate: " + (readiness.modeAllowed ? "OK" : "BLOCKED") + "\nCost gate: " + (paidAllowed ? "OK" : "BLOCKED") + "\nAI execution: " + (armed ? "ARMED" : "OFF / BLOCKED") + "\n\nCatatan: label cloudflare_free adalah pengaturan lokal, bukan jaminan gratis dari Cloudflare. Periksa plan, kuota, dan aturan overage akun sebelum mengaktifkan.";
}

async function executeTask(env, chatId, short) {
  const readiness = getProviderReadiness(env);
  const selectedProvider = readiness.provider;
  const executionMode = readiness.mode;
  if (!readiness.configured) {
    return "⚙️ Mesin AI belum siap. Provider, model, kredensial, endpoint, atau binding belum lengkap. Tidak ada inference yang dipanggil.";
  }

  const policy = await env.DB.prepare("SELECT paid_execution_enabled, monthly_budget_usd FROM cost_policy WHERE id=1").first();
  if (executionMode === "paid" && (!policy?.paid_execution_enabled || Number(policy?.monthly_budget_usd || 0) <= 0)) return "COST CONTROLLER: eksekusi diblokir. Persetujuan berbayar belum aktif dan budget masih $0. Tidak ada API dipanggil.";
  if (!readiness.modeAllowed) return selectedProvider === "cloudflare-workers-ai"
    ? "COST CONTROLLER: Workers AI hanya berjalan saat AI_EXECUTION_MODE=cloudflare_free. Tidak ada inference dijalankan."
    : "COST CONTROLLER: provider ini hanya berjalan saat AI_EXECUTION_MODE=free atau paid. Tidak ada API dipanggil.";
  const matches = await env.DB.prepare(
    "SELECT t.id, t.workspace, t.title, t.instruction, t.acceptance_criteria, t.status, t.assigned_agent_id, a.name AS agent_name, a.role, a.description, a.status AS agent_status FROM tasks t LEFT JOIN agents a ON a.id = t.assigned_agent_id WHERE t.owner_chat_id = ? AND t.id LIKE ? LIMIT 2"
  ).bind(String(chatId), `${short}%`).all();

  if (!matches.results?.length) return "Tugas tidak ditemukan. Gunakan /tasks.";
  if (matches.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas. Gunakan lebih banyak karakter.";
  const task = matches.results[0];
  if (!["READY", "REVISION"].includes(task.status) || !task.assigned_agent_id) {
    return "Tugas belum siap dieksekusi. Jalankan /dispatch <id> terlebih dahulu.";
  }
  if (task.agent_status !== "ACTIVE") {
    return "⛔ Agent yang ditugaskan sedang tidak aktif atau tidak ditemukan. Tidak ada inference dijalankan.";
  }
  const dependency = await env.DB.prepare(
    "SELECT p.id, p.status, p.title FROM task_dependencies d JOIN tasks p ON p.id = d.parent_task_id WHERE d.child_task_id = ? AND d.owner_chat_id = ? LIMIT 1"
  ).bind(task.id, String(chatId)).first();
  if (dependency && !isProductionStageUnlocked(dependency.status)) {
    return "⛔ Tahap ini masih terkunci. Selesaikan dan setujui tahap sebelumnya [" + dependency.id.slice(0,8) + "] terlebih dahulu. Status: " + dependency.status;
  }

  if (dependency) {
    const previousArtifact = await env.DB.prepare(
      "SELECT a.title, a.content FROM task_artifacts a WHERE a.task_id = ? AND a.created_by = 'AGENT' ORDER BY a.created_at DESC LIMIT 1"
    ).bind(dependency.id).first();
    task.previous_stage_context = formatPreviousStageContext(previousArtifact);
  } else {
    task.previous_stage_context = "";
  }
  task.memory_context = await getAgentMemoryContext(env, chatId, task.workspace, task.assigned_agent_id);
  const runId = crypto.randomUUID();
  const provider = (env.AI_PROVIDER || "openai").toLowerCase();
  const model = env.AI_MODEL;
  const claimed = await env.DB.prepare(
    "UPDATE tasks SET status = 'IN_PROGRESS', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND owner_chat_id = ? AND status IN ('READY', 'REVISION') RETURNING id"
  ).bind(task.id, String(chatId)).first();
  if (!claimed) return "⛔ Task baru saja diambil proses lain atau statusnya berubah. Tidak ada eksekusi duplikat dijalankan.";
  try {
    await env.DB.prepare(
      "INSERT INTO task_runs (id, task_id, agent_id, status, provider, model) VALUES (?, ?, ?, 'RUNNING', ?, ?)"
    ).bind(runId, task.id, task.assigned_agent_id, provider, model).run();
  } catch (error) {
    await env.DB.prepare(
      "UPDATE tasks SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status = 'IN_PROGRESS'"
    ).bind(task.status, task.id).run();
    throw error;
  }
  try {
    await env.DB.prepare(
      "INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'EXECUTION_STARTED', ?, ?)"
    ).bind(crypto.randomUUID(), task.id, task.agent_name, `run=${runId}; provider=${provider}; model=${model}`).run();
    const output = await callAIProvider(env, task);
    await env.DB.prepare(
      "UPDATE task_runs SET status = 'SUCCEEDED', result = ?, input_tokens = ?, output_tokens = ?, completed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
    ).bind(output.result, output.inputTokens, output.outputTokens, runId).run();
    await env.DB.prepare(
      "INSERT INTO provider_usage (id, task_id, run_id, workspace, provider, model, input_tokens, output_tokens, estimated_cost_usd, usage_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 'RECORDED')"
    ).bind(crypto.randomUUID(), task.id, runId, task.workspace, output.provider, output.model, output.inputTokens, output.outputTokens).run();
    const artifactContent = String(output.result || "").slice(0, 7000);
    const artifactDigest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(artifactContent));
    const artifactSha = [...new Uint8Array(artifactDigest)].map(x => x.toString(16).padStart(2, "0")).join("");
    const artifactId = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO task_artifacts (id, task_id, title, content, content_sha256, created_by) VALUES (?, ?, ?, ?, ?, 'AGENT')").bind(artifactId, task.id, "AI output: " + task.title.slice(0, 130), artifactContent, artifactSha).run();
    await env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'AGENT_ARTIFACT_STORED', ?, ?)").bind(crypto.randomUUID(), task.id, task.agent_name, "artifact=" + artifactId + "; sha256=" + artifactSha).run();
    await env.DB.prepare(
      "UPDATE tasks SET status = 'WAITING_INPUT', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
    ).bind(task.id).run();
    await env.DB.prepare("UPDATE task_retry_attempts SET status = 'SUCCEEDED' WHERE task_id = ? AND status = 'REQUESTED'").bind(task.id).run();
    await env.DB.prepare("UPDATE task_revision_requests SET status = 'RESOLVED', resolved_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE task_id = ? AND status IN ('OPEN','IN_PROGRESS')").bind(task.id).run();
    await env.DB.prepare(
      "INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'EXECUTION_SUCCEEDED', ?, ?)"
    ).bind(crypto.randomUUID(), task.id, task.agent_name, `run=${runId}; provider=${output.provider}; model=${output.model}`).run();
    return `🟡 Eksekusi tugas ${shortId(task.id)} berhasil oleh ${task.agent_name}, tetapi menunggu pemeriksaan Owner.\nStatus: WAITING_INPUT\nProvider: ${output.provider}\nModel: ${output.model}\nArtifact: ${artifactId.slice(0, 8)}\n\nHASIL:\n${output.result.slice(0, 3000)}\n\nJalankan /criteria dan /review sebelum tugas dinyatakan selesai.`;
  } catch (error) {
    console.error("AI execution failed:", error);
    const message = String(error?.message || error).slice(0, 900);
    await env.DB.prepare(
      "UPDATE task_runs SET status = 'FAILED', error_message = ?, completed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
    ).bind(message, runId).run();
    await env.DB.prepare(
      "UPDATE tasks SET status = 'FAILED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
    ).bind(task.id).run();
    await env.DB.prepare("UPDATE task_retry_attempts SET status = 'FAILED' WHERE task_id = ? AND status = 'REQUESTED'").bind(task.id).run();
    await env.DB.prepare(
      "INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'EXECUTION_FAILED', 'SYSTEM', ?)"
    ).bind(crypto.randomUUID(), task.id, `run=${runId}; ${message}`).run();
    return `❌ Eksekusi gagal. Run: ${shortId(runId)}\n${message}\n\nTugas ditandai FAILED.`;
  }
}

async function costReport(env) {
  const x = await env.DB.prepare("SELECT COUNT(*) AS calls, SUM(CASE WHEN estimated_cost_usd IS NULL THEN 1 ELSE 0 END) AS unpriced_calls, COALESCE(SUM(input_tokens),0) AS input_tokens, COALESCE(SUM(output_tokens),0) AS output_tokens, COALESCE(SUM(estimated_cost_usd),0) AS cost_usd FROM provider_usage WHERE created_at >= strftime('%Y-%m-01T00:00:00Z','now')").first();
  const p = await env.DB.prepare("SELECT paid_execution_enabled, monthly_budget_usd FROM cost_policy WHERE id=1").first();
  return "AI COST REPORT (bulan berjalan)\nPanggilan: " + (x?.calls || 0) + "\nInput token: " + (x?.input_tokens || 0) + "\nOutput token: " + (x?.output_tokens || 0) + "\nPanggilan belum dihitung tarifnya: " + (x?.unpriced_calls || 0) + "\nBiaya terestimasi: $" + Number(x?.cost_usd || 0).toFixed(4) + " USD\nPaid execution: " + (p?.paid_execution_enabled ? "ENABLED" : "DISABLED") + "\nBudget bulanan: $" + Number(p?.monthly_budget_usd || 0).toFixed(2) + " USD\nCatatan: biaya terestimasi belum mencakup panggilan yang belum memiliki tarif.";
}
async function budgetStatus(env) {
  const p = await env.DB.prepare("SELECT paid_execution_enabled, monthly_budget_usd FROM cost_policy WHERE id=1").first();
  return "COST POLICY\nPaid execution: " + (p?.paid_execution_enabled ? "ENABLED" : "DISABLED") + "\nBudget bulanan: $" + Number(p?.monthly_budget_usd || 0).toFixed(2) + " USD\nDefault: OFF dan $0. Perubahan memerlukan persetujuan Owner.";
}
async function providerStatus(env) {
  const readiness = getProviderReadiness(env);
  const provider = readiness.provider;
  const cloudflare = readiness.cloudflare;
  const model = env.AI_MODEL || "belum dipilih";
  const mode = cloudflare ? "native Workers AI binding" : (env.AI_API_MODE || "otomatis");
  const configured = readiness.configured;
  return [
    "🔌 AI PROVIDER STATUS",
    `Provider: ${provider}`,
    `Model: ${model}`,
    `API mode: ${mode}`,
    `Binding/Credentials: ${configured ? "TERKONFIGURASI" : "BELUM TERKONFIGURASI"}`,
    "Inference tetap OFF sampai AI_EXECUTION_MODE diaktifkan secara eksplisit.",
  ].join("\n");
}

async function taskResult(env, chatId, short) {
  const task = await env.DB.prepare(
    "SELECT id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2"
  ).bind(String(chatId), `${short}%`).all();
  if (!task.results?.length) return "Tugas tidak ditemukan.";
  if (task.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const runs = await env.DB.prepare(
    "SELECT status, model, result, error_message, started_at FROM task_runs WHERE task_id = ? ORDER BY started_at DESC LIMIT 1"
  ).bind(task.results[0].id).first();
  if (!runs) return "Belum ada riwayat eksekusi untuk tugas ini.";
  return runs.status === "SUCCEEDED"
    ? `HASIL EKSEKUSI\nStatus: ${runs.status}\nModel: ${runs.model}\n\n${(runs.result || "").slice(0, 3000)}`
    : `EKSEKUSI: ${runs.status}\n${runs.error_message || "Belum ada hasil."}`;
}

async function deliverArtifact(env, chatId, input) {
  const parts = input.trim().split(/\s+/);
  const short = parts.shift();
  const payload = parts.join(" ").trim();
  const separator = payload.indexOf("|");
  if (!short || separator < 1) return "Format: /deliver <id> <judul | isi>";
  const title = payload.slice(0, separator).trim();
  const content = payload.slice(separator + 1).trim();
  if (!title || !content) return "Judul dan isi artefak wajib diisi.";
  if (title.length > 160 || content.length > 7000) return "Batas: judul 160 karakter, isi 7.000 karakter.";
  const rows = await env.DB.prepare(
    "SELECT id, workspace, status FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2"
  ).bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID tugas terlalu pendek dan cocok dengan beberapa tugas.";
  const task = rows.results[0];
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
  const hash = [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO task_artifacts (id, task_id, title, content, content_sha256, created_by) VALUES (?, ?, ?, ?, ?, 'OWNER')"
  ).bind(id, task.id, title, content, hash).run();
  await env.DB.prepare(
    "INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'ARTIFACT_DRAFT_STORED', 'OWNER', ?)"
  ).bind(crypto.randomUUID(), task.id, "artifact=" + id + "; sha256=" + hash).run();
  return "📄 Artefak draft tersimpan.\nTugas: " + shortId(task.id) + " (" + task.workspace + ")\nArtefak: " + shortId(id) + "\nJudul: " + title + "\nStatus: DRAFT\nSHA-256: " + hash + "\n\nArtefak belum disetujui atau dinyatakan selesai. Gunakan /artifacts " + shortId(task.id) + " untuk melihat daftar.";
}

async function listArtifacts(env, chatId, short) {
  const rows = await env.DB.prepare(
    "SELECT id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2"
  ).bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID tugas terlalu pendek dan cocok dengan beberapa tugas.";
  const taskId = rows.results[0].id;
  const artifacts = await env.DB.prepare(
    "SELECT id, title, status, created_at, content_sha256 FROM task_artifacts WHERE task_id = ? ORDER BY created_at DESC LIMIT 10"
  ).bind(taskId).all();
  if (!artifacts.results?.length) return "Belum ada artefak untuk tugas " + shortId(taskId) + ".";
  return "📚 ARTEFAK TUGAS " + shortId(taskId) + "\n\n" + artifacts.results.map(a =>
    shortId(a.id) + " · " + a.status + "\n" + a.title + "\nSHA-256: " + a.content_sha256.slice(0, 16) + "…"
  ).join("\n\n");
}

async function getArtifact(env, chatId, input) {
  const parts = input.trim().split(/\s+/);
  const taskShort = parts.shift();
  const artifactShort = parts.shift();
  if (!taskShort || !artifactShort) return "Format: /artifactget <id_tugas> <id_artefak>";
  const tasks = await env.DB.prepare(
    "SELECT id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2"
  ).bind(String(chatId), taskShort + "%").all();
  if (!tasks.results?.length) return "Tugas tidak ditemukan.";
  if (tasks.results.length > 1) return "ID tugas terlalu pendek dan cocok dengan beberapa tugas.";
  const rows = await env.DB.prepare(
    "SELECT id, title, content, status, content_sha256 FROM task_artifacts WHERE task_id = ? AND id LIKE ? LIMIT 2"
  ).bind(tasks.results[0].id, artifactShort + "%").all();
  if (!rows.results?.length) return "Artefak tidak ditemukan pada tugas tersebut.";
  if (rows.results.length > 1) return "ID artefak terlalu pendek dan cocok dengan beberapa artefak.";
  const a = rows.results[0];
  return "📄 " + a.title + "\nStatus: " + a.status + "\nSHA-256: " + a.content_sha256 + "\n\n" + a.content.slice(0, 3500);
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
        reply = "🟢 AI Operations HQ\n\nTelegram Gateway: ONLINE\nBackend: ONLINE\nDatabase D1: TERHUBUNG\nTask Manager: AKTIF\nAI execution: BELUM AKTIF\nQuality Control: BASELINE AKTIF (review owner diperlukan)";
        break;
      case "/work": {
        if (!args) { reply = "Format: /work <instruksi>"; break; }
        const id = await createTask(env, chatId, "HQ", args);
        reply = "✅ Tugas HQ berhasil disimpan.\nID: " + id + "\nWorkspace: HQ\nStatus: CREATED\n\nGunakan /dispatch " + id.slice(0,8) + " lalu /execute " + id.slice(0,8) + " jika mesin AI sudah aktif.";
        break;
      }
      case "/workprb":
      case "/worknara": {
        if (!args) { reply = `Format: ${command} <instruksi>`; break; }
        const workspace = command === "/workprb" ? "PRB" : "NARA";
        const id = await createTask(env, chatId, workspace, args);
        const stages = await createProductionWorkflow(env, chatId, { id, workspace }, args);
        reply = "🏭 PRODUCTION WORKFLOW DIBUAT\nWorkspace: " + workspace + "\nBrief: " + args.slice(0, 220) + "\n\n" + stages.map(x => x.order + ". [" + x.id.slice(0,8) + "] " + x.title + "\n   Agent: " + x.agent + " · READY").join("\n") + "\n\nAlur berurutan: selesaikan tahap, jalankan /review lalu /approve. Tahap berikutnya baru dapat dieksekusi setelah tahap sebelumnya disetujui.\nAI inference tetap mengikuti provider dan cost gate.";
        break;
      }
      case "/productionstatus":
        reply = args ? await productionStatus(env, chatId, args.trim().split(/\s+/)[0]) : "Format: /productionstatus <workflow-id>";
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
      case "/criteria":
        reply = args ? await setTaskCriteria(env, chatId, args) : "Format: /criteria <id> <kriteria1 | kriteria2>";
        break;
      case "/review":
        reply = args ? await reviewTask(env, chatId, args.split(/\s+/)[0]) : "Format: /review <id>";
        break;
      case "/approve":
        reply = args ? await approveTask(env, chatId, args.split(/\s+/)[0]) : "Format: /approve <id>";
        break;
      case "/reject":
        reply = args ? await rejectTask(env, chatId, args) : "Format: /reject <id> <alasan revisi>";
        break;
      case "/diagnose":
        reply = args ? await diagnoseTask(env, chatId, args.split(/\s+/)[0]) : "Format: /diagnose <id>";
        break;
      case "/repairplan":
        reply = args ? await createRepairPlan(env, chatId, args) : "Format: /repairplan <id> <diagnosis | tindakan>";
        break;
      case "/repairlog":
        reply = args ? await repairLog(env, chatId, args.split(/\s+/)[0]) : "Format: /repairlog <id>";
        break;
      case "/verify":
        reply = args ? await verifyTask(env, chatId, args.split(/\s+/)[0]) : "Format: /verify <id>";
        break;
      case "/verifylog":
        reply = args ? await verificationLog(env, chatId, args.split(/\s+/)[0]) : "Format: /verifylog <id>";
        break;
      case "/tasks":
        reply = await listTasks(env, chatId);
        break;
      case "/agents":
        reply = await listAgents(env);
        break;
      case "/dispatch":
        reply = args ? await dispatchTask(env, chatId, args.split(/\s+/)[0]) : "Format: /dispatch <id>";
        break;
      case "/execute":
        reply = args ? await executeTask(env, chatId, args.split(/\s+/)[0]) : "Format: /execute <id>";
        break;
      case "/workstatus":
        reply = await workEngineStatus(env);
        break;
      case "/remember":
        reply = args ? await rememberAgent(env, chatId, args) : "Format: /remember <scope> <judul | informasi>";
        break;
      case "/memories":
        reply = await listAgentMemory(env, chatId, args || "hq");
        break;
      case "/forgetmemory":
        reply = args ? await archiveAgentMemory(env, chatId, args.split(/\s+/)[0]) : "Format: /forgetmemory <id>";
        break;
      case "/toolread": {
        const parts = args.trim().split(/\s+/);
        const taskId = parts.shift();
        const fields = parts.join(" ").split("|");
        if (!taskId || fields.length < 2) reply = "Format: /toolread <task-id> <github.read_file|task.list_artifacts|task.read_artifact | input>";
        else reply = await executeOwnerReadTool(env, chatId, taskId, fields.shift().trim(), fields.join("|").trim());
        break;
      }
      case "/toolruns":
        reply = args ? await listOwnerToolRuns(env, chatId, args.split(/\\s+/)[0]) : "Format: /toolruns <task-id>";
        break;
      case "/retrylog":
        reply = args ? await retryHistory(env, chatId, args.split(/\\s+/)[0]) : "Format: /retrylog <task-id>";
        break;
      case "/retry":
        reply = args ? await retryTask(env, chatId, args.split(/\\s+/)[0]) : "Format: /retry <task-id>";
        break;
      case "/revisions":
        reply = args ? await revisionHistory(env, chatId, args.split(/\s+/)[0]) : "Format: /revisions <task-id>";
        break;
      case "/hqreport":
        reply = await hqReport(env, chatId);
        break;
      case "/subtask":
        reply = args ? await createSubtask(env, chatId, args) : "Format: /subtask <parent-id> <instruksi>";
        break;
      case "/subtasks":
        reply = args ? await listSubtasks(env, chatId, args.split(/\s+/)[0]) : "Format: /subtasks <parent-id>";
        break;
      case "/provider":
        reply = await providerStatus(env);
        break;
      case "/providers":
        reply = providerCatalogText();
        break;
      case "/cost":
        reply = await costReport(env);
        break;
      case "/budget":
        reply = await budgetStatus(env);
        break;
      case "/taskresult":
        reply = args ? await taskResult(env, chatId, args.split(/\s+/)[0]) : "Format: /taskresult <id>";
        break;
      case "/deliver":
        reply = args ? await deliverArtifact(env, chatId, args) : "Format: /deliver <id> <judul | isi>";
        break;
      case "/artifacts":
        reply = args ? await listArtifacts(env, chatId, args.split(/\s+/)[0]) : "Format: /artifacts <id>";
        break;
      case "/artifactget":
        reply = args ? await getArtifact(env, chatId, args) : "Format: /artifactget <id_tugas> <id_artefak>";
        break;
      case "/ghstatus":
        reply = await githubDraftStatus(env);
        break;
      case "/ghdraft": {
        const parts = args.trim().split(/\s+/);
        const short = parts.shift();
        const fields = parts.join(" ").split("|");
        if (!short || fields.length < 3) {
          reply = "Format: /ghdraft <id> <path | judul | isi>";
          break;
        }
        const path = fields.shift().trim();
        const title = fields.shift().trim();
        const content = fields.join("|").trim();
        const rows = await env.DB.prepare("SELECT id, workspace FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
        if (!rows.results?.length) {
          reply = "Tugas tidak ditemukan.";
          break;
        }
        if (rows.results.length > 1) {
          reply = "ID tugas terlalu pendek dan cocok dengan beberapa tugas.";
          break;
        }
        if (!env.GITHUB_TOKEN) {
          reply = "GitHub Draft Writer belum aktif: GITHUB_TOKEN belum dikonfigurasi. Tidak ada perubahan ke GitHub.";
          break;
        }
        const task = rows.results[0];
        const result = await createGithubDraft(env, task, path, title, content);
        await env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'GITHUB_DRAFT_PR_CREATED', 'SYSTEM', ?)").bind(crypto.randomUUID(), task.id, JSON.stringify(result)).run();
        reply = "DRAFT PULL REQUEST DIBUAT\nTask: " + task.id.slice(0, 8) + "\nBranch: " + result.branch + "\nFile: " + result.path + "\nPR: " + result.url + "\n\nBelum di-merge atau di-deploy. Owner harus review manual.";
        break;
      }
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
    if (url.pathname.startsWith("/api/prb/")) return handlePrbApi(request, env);
    if (url.pathname === "/admin") {
      return Response.redirect(new URL("/admin/", request.url), 308);
    }
    if (url.pathname.startsWith("/admin/")) {
      if (!env.ASSETS) return new Response("PRB Admin assets belum dikonfigurasi.", { status: 503 });
      const assetUrl = new URL(request.url);
      assetUrl.pathname = url.pathname.slice("/admin".length) || "/index.html";
      return env.ASSETS.fetch(new Request(assetUrl, request));
    }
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
