import { githubDraftStatus, createGithubDraft } from "./github-drafts.js";
import { fetchIndodax24hTicker, fetchIndodaxDepth, fetchIndodaxTrades } from "./indodax-public.js";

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
    notes: "Belum diaktifkan pada jalur produksi awal; perlu validasi autentikasi dan kuota terpisah.",
  },
  {
    id: "groq-compatible",
    label: "Groq",
    apiMode: "chat_completions",
    endpoint: "Custom endpoint required",
    notes: "Jalur pertama: Groq Free + openai/gpt-oss-20b. Gunakan akun Free tanpa upgrade Developer; kuota Free mengikuti Console.",
  },
  {
    id: "cloudflare-ai-compatible",
    label: "Cloudflare Workers AI",
    apiMode: "Provider-specific",
    endpoint: "Not wired in this adapter yet",
    notes: "Integrasi native perlu adapter khusus dan pemeriksaan kuota akun.",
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
  return "🧭 AI PROVIDER REGISTRY\\n\\n" + PROVIDER_CATALOG.map((p, i) =>
    `${i + 1}. ${p.label} [${p.id}]\\n   Format: ${p.apiMode}\\n   Endpoint: ${p.endpoint}\\n   ${p.notes}`
  ).join("\\n\\n") + "\\n\\nCatatan: katalog ini adalah peta integrasi, bukan konfirmasi bahwa layanan sedang gratis atau sudah aktif. Periksa kuota dan ketentuan resmi sebelum mengaktifkan provider.";
}

function helpText() {
  return [
    "🤖 AI OPERATIONS HQ",
    "",
    "Perintah:",
    "/start - Mulai",
    "/help - Bantuan",
    "/status - Status sistem",
    "/myid - Tampilkan ID Telegram untuk konfigurasi Owner dashboard",
    "/task <instruksi> - Buat dan simpan tugas",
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
    "/orchestrate <id> - AI Manager membuat workflow berurutan (butuh provider yang diizinkan)",
    "/workflow <id> - Lihat status, progres, dan Agent workflow",
    "/schedule - Kelola jadwal Owner (jadwal baru PAUSED)",
    "/tools [agent_id] - Lihat registry dan izin tool Agent (Owner)",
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

async function listTasks(env, chatId) {
  const result = await env.DB.prepare(
    "SELECT t.id, t.workspace, t.title, t.status, t.priority, t.created_at, a.name AS agent_name FROM tasks t LEFT JOIN agents a ON a.id = t.assigned_agent_id WHERE t.owner_chat_id = ? ORDER BY t.created_at DESC LIMIT 10"
  ).bind(String(chatId)).all();
  if (!result.results?.length) return "Belum ada tugas tersimpan. Kirim /task <instruksi> untuk membuat tugas.";
  return "📋 10 TUGAS TERBARU\n\n" + result.results.map((t, i) =>
    `${i + 1}. [${shortId(t.id)}] ${t.workspace} · ${t.status}${t.agent_name ? ` · ${t.agent_name}` : ""}\n${t.title}`
  ).join("\n\n");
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

export async function reviewTask(env, chatId, short) {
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
    evidence.push("Pemeriksaan semantik belum otomatis tersedia; Owner perlu mencocokkan hasil dengan setiap kriteria.");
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

export async function approveTask(env, chatId, short) {
  const rows = await env.DB.prepare("SELECT id, status FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const task = rows.results[0];
  const workflow = await env.DB.prepare("SELECT w.status FROM workflow_run_tasks wrt JOIN workflow_runs w ON w.id = wrt.workflow_id WHERE wrt.task_id = ? LIMIT 1").bind(task.id).first();
  if (workflow && workflow.status !== "WAITING_OWNER") return "Workflow tidak sedang menunggu persetujuan Owner (status " + workflow.status + ").";
  if (task.status !== "WAITING_INPUT") return "Tugas tidak sedang menunggu persetujuan Owner.";
  const review = await env.DB.prepare("SELECT id, outcome FROM task_reviews WHERE task_id = ? ORDER BY created_at DESC LIMIT 1").bind(task.id).first();
  if (!review || review.outcome !== "NEEDS_OWNER_REVIEW") return "Persetujuan ditolak. Jalankan /review dan pastikan hasilnya NEEDS_OWNER_REVIEW.";
  await env.DB.prepare("UPDATE tasks SET status = 'COMPLETED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status = 'WAITING_INPUT'").bind(task.id).run();
  await env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'OWNER_APPROVED', 'OWNER', ?)").bind(crypto.randomUUID(), task.id, "review=" + review.id).run();
  await recordWorkflowTaskCompleted(env, task.id);
  return "✅ Tugas " + shortId(task.id) + " disetujui Owner dan ditandai COMPLETED. Ini keputusan Owner, bukan klaim QC otomatis PASS.";
}

async function rejectTask(env, chatId, input) {
  const parts = input.trim().split(/\s+/); const short = parts.shift(); const reason = parts.join(" ").trim();
  if (!short || !reason) return "Format: /reject <id> <alasan revisi>";
  const rows = await env.DB.prepare("SELECT id, status FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const task = rows.results[0];
  const workflow = await env.DB.prepare("SELECT w.status FROM workflow_run_tasks wrt JOIN workflow_runs w ON w.id = wrt.workflow_id WHERE wrt.task_id = ? LIMIT 1").bind(task.id).first();
  if (workflow && workflow.status !== "WAITING_OWNER") return "Workflow tidak sedang menunggu keputusan Owner (status " + workflow.status + ").";
  if (task.status !== "WAITING_INPUT") return "Tugas tidak sedang menunggu pemeriksaan Owner.";
  await env.DB.prepare("UPDATE tasks SET status = 'REVISION', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status = 'WAITING_INPUT'").bind(task.id).run();
  await env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'OWNER_REVISION_REQUESTED', 'OWNER', ?)").bind(crypto.randomUUID(), task.id, reason.slice(0, 1000)).run();
  await recordWorkflowOwnerRejection(env, task.id, reason);
  return "📝 Tugas " + shortId(task.id) + " dikembalikan untuk revisi.\nAlasan: " + reason.slice(0, 1000);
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
  return "🔬 VERIFICATION " + shortId(taskId) + "\\nOutcome: " + outcome + "\\nMetode: pemeriksaan bukti deterministik\\n\\n" + evidence.map(x => "• " + x).join("\n") + (outcome === "NEEDS_OWNER_REVIEW" ? "\\n\\nBelum PASS. Owner harus menilai hasil terhadap kriteria penerimaan." : "");
}

async function verificationLog(env, chatId, short) {
  const rows = await env.DB.prepare("SELECT id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const logs = await env.DB.prepare("SELECT outcome, verification_method, evidence, created_at FROM task_verifications WHERE task_id = ? ORDER BY created_at DESC LIMIT 10").bind(rows.results[0].id).all();
  if (!logs.results?.length) return "Belum ada riwayat verifikasi.";
  return "🧪 VERIFICATION LOG " + shortId(rows.results[0].id) + "\\n\\n" + logs.results.map(x => x.outcome + " · " + x.created_at + "\\n" + x.evidence).join("\\n\\n");
}

async function cancelTask(env, chatId, short) {
  const result = await env.DB.prepare(
    "UPDATE tasks SET status = 'CANCELLED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE owner_chat_id = ? AND id LIKE ? AND status IN ('CREATED', 'READY', 'WAITING_INPUT') RETURNING id"
  ).bind(String(chatId), `${short}%`).all();
  if (result.results?.length === 1) {
    await recordWorkflowTaskFailure(env, result.results[0].id, "Task cancelled by Owner", "OWNER");
    return `Tugas ${shortId(result.results[0].id)} berhasil dibatalkan.`;
  }
  if (result.results?.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas. Gunakan lebih banyak karakter ID.";
  return "Tugas tidak ditemukan atau statusnya tidak memungkinkan pembatalan.";
}


async function listAgents(env) {
  const result = await env.DB.prepare(
    "SELECT id, name, role, description, department, mission, permission_scope, kpis, status, character_id, character_name, character_visual_identity FROM agents ORDER BY character_name, department, name"
  ).all();
  if (!result.results?.length) return "Belum ada Agent terdaftar.";
  const grouped = new Map();
  for (const agent of result.results) {
    const key = agent.character_id || "internal-" + agent.id;
    if (!grouped.has(key)) grouped.set(key, { character_name: agent.character_name, visual: agent.character_visual_identity, status: agent.status, profiles: [] });
    const group = grouped.get(key);
    group.profiles.push(agent);
    if (agent.status !== "ACTIVE") group.status = agent.status;
  }
  return "🤖 AI EMPLOYEE REGISTRY\n\n" + [...grouped.values()].map((group) => {
    const profiles = group.profiles;
    const departments = [...new Set(profiles.map((a) => a.department || "HQ"))].join(", ");
    const missions = [...new Set(profiles.map((a) => a.mission || a.description).filter(Boolean))];
    return `• ${group.character_name || "Internal QA"} [${group.status}]\n  Karakter: ${group.visual || "Fungsi internal tanpa karakter visual"}\n  Divisi: ${departments}\n  Spesialisasi: ${profiles.map((a) => a.role).join(", ")}\n  Profil kerja: ${profiles.map((a) => a.name).join(", ")}\n  Misi: ${missions.join(" | ")}\n  Izin tertinggi: ${profiles.some((a) => a.permission_scope === "EXTERNAL_ACTION") ? "EXTERNAL_ACTION" : profiles.some((a) => a.permission_scope === "EXECUTE_INTERNAL") ? "EXECUTE_INTERNAL" : profiles.some((a) => a.permission_scope === "DRAFT") ? "DRAFT" : "READ"}`;
  }).join("\n\n");
}

export function chooseAgent(workspace, instruction) {
  const value = String(instruction || "").toLowerCase();
  if (workspace === "PRB") {
    if (/affiliate|shopee|produk|produk|komisi|listing|reseller|dropship/.test(value)) return "prb-product-growth";
    if (/promosi|marketing|konten|instagram|tiktok|facebook|iklan|kampanye/.test(value)) return "prb-marketing";
    if (/keuangan|laba|profit|biaya|modal|cashflow|laporan/.test(value)) return "shared-finance";
    if (/pelanggan|customer|retensi|komplain|ulasan|repeat|booking/.test(value)) return "prb-customer-insight";
    return "prb-operations";
  }
  if (workspace === "NARA") {
    if (/riset|research|tren|audiens|kompetitor|topik/.test(value)) return "research-analyst";
    if (/upload|publikasi|distribusi|judul|thumbnail|analytics|analitik|retensi/.test(value)) return "nara-distribution";
    if (/storyboard|visual|gambar|prompt|scene|adegan|editing|video|produksi/.test(value)) return "nara-production";
    return "nara-script";
  }
  if (/database|postgres|sql|backend|api|cloudflare|github|server|kode|coding|arsitektur|infrastruktur/.test(value)) return "platform-engineer";
  if (/riset|research|analisis|analisa|bandingkan|validasi|data|informasi/.test(value)) return "research-analyst";
  if (/keuangan|laba|profit|biaya|modal|cashflow|laporan/.test(value)) return "shared-finance";
  if (/kualitas|qc|review|periksa|validasi hasil/.test(value)) return "qa-reviewer";
  return "hq-orchestrator";
}



export async function workflowGuard(env, taskId) {
  const membership = await env.DB.prepare(
    "SELECT wrt.workflow_id, wrt.task_role, w.status AS workflow_status, w.root_task_id FROM workflow_run_tasks wrt JOIN workflow_runs w ON w.id = wrt.workflow_id WHERE wrt.task_id = ? ORDER BY w.created_at DESC LIMIT 1"
  ).bind(taskId).first();
  if (!membership) return { ok: true, workflow: null };
  if (membership.task_role === "ROOT") {
    return { ok: false, message: "Tugas ini adalah wadah/root workflow. Dispatch sub-tugasnya, bukan root." };
  }
  if (!["READY", "RUNNING"].includes(membership.workflow_status)) {
    return { ok: false, message: "Workflow belum dapat dijalankan (status " + membership.workflow_status + "). Periksa /workflow <id>." };
  }
  const blockers = await env.DB.prepare(
    "SELECT t.id, t.title, t.status FROM task_dependencies d JOIN tasks t ON t.id = d.depends_on_task_id WHERE d.workflow_id = ? AND d.task_id = ? AND t.status <> 'COMPLETED' ORDER BY t.created_at"
  ).bind(membership.workflow_id, taskId).all();
  if (blockers.results?.length) {
    const details = blockers.results.map(x => shortId(x.id) + " " + x.status + ": " + x.title).join("; ");
    return { ok: false, message: "Tugas tertahan oleh dependency yang belum COMPLETED: " + details + ". Selesaikan dan setujui prasyarat lebih dahulu." };
  }
  return { ok: true, workflow: membership };
}

async function recordWorkflowWaitingOwner(env, taskId) {
  const membership = await env.DB.prepare("SELECT wrt.workflow_id, wrt.task_role, w.root_task_id FROM workflow_run_tasks wrt JOIN workflow_runs w ON w.id = wrt.workflow_id WHERE wrt.task_id = ? LIMIT 1").bind(taskId).first();
  if (!membership || membership.task_role !== "SUBTASK") return;
  await env.DB.batch([
    env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) SELECT ?, ?, 'WAITING_OWNER', 'SYSTEM', 'SYSTEM', ? WHERE EXISTS (SELECT 1 FROM workflow_runs WHERE id = ? AND status IN ('RUNNING', 'READY'))").bind(crypto.randomUUID(), membership.workflow_id, JSON.stringify({task_id:taskId,gate:'OWNER_REVIEW'}), membership.workflow_id),
    env.DB.prepare("UPDATE workflow_runs SET status = 'WAITING_OWNER', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status IN ('RUNNING', 'READY')").bind(membership.workflow_id)
  ]);
}
async function recordWorkflowTaskCompleted(env, taskId) {
  const membership = await env.DB.prepare(
    "SELECT wrt.workflow_id, wrt.task_role, w.root_task_id FROM workflow_run_tasks wrt JOIN workflow_runs w ON w.id = wrt.workflow_id WHERE wrt.task_id = ? LIMIT 1"
  ).bind(taskId).first();
  if (!membership || membership.task_role !== "SUBTASK") return;
  await env.DB.batch([
    env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'OWNER_APPROVED', 'OWNER', 'OWNER', ?)").bind(crypto.randomUUID(), membership.workflow_id, JSON.stringify({task_id:taskId})),
    env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'TASK_COMPLETED', 'SYSTEM', 'SYSTEM', ?)").bind(crypto.randomUUID(), membership.workflow_id, JSON.stringify({task_id:taskId,approval:"OWNER"}))
  ]);
  const progress = await env.DB.prepare(
    "SELECT COUNT(*) AS total, SUM(CASE WHEN t.status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed, SUM(CASE WHEN t.status IN ('FAILED', 'CANCELLED') THEN 1 ELSE 0 END) AS blocked FROM workflow_run_tasks wrt JOIN tasks t ON t.id = wrt.task_id WHERE wrt.workflow_id = ? AND wrt.task_role = 'SUBTASK'"
  ).bind(membership.workflow_id).first();
  if (Number(progress?.blocked || 0) > 0) return;
  if (Number(progress?.total || 0) > 0 && Number(progress?.completed || 0) === Number(progress.total)) {
    await env.DB.batch([
      env.DB.prepare("UPDATE workflow_runs SET status = 'COMPLETED', completed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status IN ('RUNNING', 'WAITING_OWNER')").bind(membership.workflow_id),
      env.DB.prepare("UPDATE tasks SET status = 'COMPLETED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status NOT IN ('COMPLETED', 'CANCELLED')").bind(membership.root_task_id),
      env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'COMPLETED', 'SYSTEM', 'SYSTEM', ?)").bind(crypto.randomUUID(), membership.workflow_id, JSON.stringify({completed_subtasks:progress.completed,total_subtasks:progress.total})),
      env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'WORKFLOW_COMPLETED', 'SYSTEM', ?)").bind(crypto.randomUUID(), membership.root_task_id, "Semua sub-tugas telah diselesaikan dan disetujui Owner.")
    ]);
  } else {
    await env.DB.batch([
      env.DB.prepare("UPDATE workflow_runs SET status = 'READY', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status = 'WAITING_OWNER'").bind(membership.workflow_id),
      env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'READY', 'SYSTEM', 'SYSTEM', ?)").bind(crypto.randomUUID(), membership.workflow_id, JSON.stringify({after_owner_approval:true,completed_subtasks:progress.completed,total_subtasks:progress.total}))
    ]);
  }
}

async function recordWorkflowTaskFailure(env, taskId, reason, actorType = "SYSTEM") {
  const membership = await env.DB.prepare(
    "SELECT workflow_id, task_role FROM workflow_run_tasks WHERE task_id = ? LIMIT 1"
  ).bind(taskId).first();
  if (!membership) return;
  const details = JSON.stringify({task_id:taskId,reason:String(reason || "").slice(0,900)});
  if (membership.task_role === "ROOT") {
    await env.DB.batch([
      env.DB.prepare("UPDATE workflow_runs SET status = 'CANCELLED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status IN ('PLANNED', 'READY', 'RUNNING', 'WAITING_OWNER', 'FAILED')").bind(membership.workflow_id),
      env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'CANCELLED', 'OWNER', 'OWNER', ?)").bind(crypto.randomUUID(), membership.workflow_id, details)
    ]);
    return;
  }
  if (membership.task_role !== "SUBTASK") return;
  if (actorType === "OWNER") {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'CANCELLED', 'OWNER', 'OWNER', ?)").bind(crypto.randomUUID(), membership.workflow_id, details),
      env.DB.prepare("UPDATE workflow_runs SET status = 'CANCELLED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status IN ('READY', 'RUNNING', 'WAITING_OWNER', 'FAILED')").bind(membership.workflow_id),
      env.DB.prepare("UPDATE tasks SET status = 'CANCELLED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status NOT IN ('COMPLETED', 'CANCELLED')").bind(membership.root_task_id),
      env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'WORKFLOW_CANCELLED', 'OWNER', ?)").bind(crypto.randomUUID(), membership.root_task_id, details)
    ]);
    return;
  }
  await env.DB.batch([
    env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'TASK_FAILED', ?, ?, ?)").bind(crypto.randomUUID(), membership.workflow_id, actorType, actorType, details),
    env.DB.prepare("UPDATE workflow_runs SET status = 'FAILED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status IN ('READY', 'RUNNING', 'WAITING_OWNER')").bind(membership.workflow_id),
    env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'FAILED', 'SYSTEM', 'SYSTEM', ?)").bind(crypto.randomUUID(), membership.workflow_id, details),
    env.DB.prepare("UPDATE tasks SET status = 'FAILED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status NOT IN ('COMPLETED', 'CANCELLED')").bind(membership.root_task_id),
    env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'WORKFLOW_FAILED', 'SYSTEM', ?)").bind(crypto.randomUUID(), membership.root_task_id, details)
  ]);
}

async function recordWorkflowOwnerRejection(env, taskId, reason) {
  const membership = await env.DB.prepare("SELECT workflow_id, task_role FROM workflow_run_tasks WHERE task_id = ? LIMIT 1").bind(taskId).first();
  if (!membership || membership.task_role !== "SUBTASK") return;
  await env.DB.batch([
    env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'OWNER_REJECTED', 'OWNER', 'OWNER', ?)")
      .bind(crypto.randomUUID(), membership.workflow_id, JSON.stringify({task_id:taskId,reason:String(reason || "").slice(0,900)})),
    env.DB.prepare("UPDATE workflow_runs SET status = 'READY', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status = 'WAITING_OWNER'").bind(membership.workflow_id),
    env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'READY', 'SYSTEM', 'SYSTEM', ?)")
      .bind(crypto.randomUUID(), membership.workflow_id, JSON.stringify({after_owner_rejection:true,task_id:taskId}))
  ]);
}

async function workflowStatus(env, chatId, short) {
  const tasks = await env.DB.prepare("SELECT id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2").bind(String(chatId), short + "%").all();
  if (!tasks.results?.length) return "Tugas tidak ditemukan.";
  if (tasks.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const taskId = tasks.results[0].id;
  const workflow = await env.DB.prepare(
    "SELECT w.* FROM workflow_runs w LEFT JOIN workflow_run_tasks wrt ON wrt.workflow_id = w.id WHERE w.root_task_id = ? OR wrt.task_id = ? ORDER BY w.created_at DESC LIMIT 1"
  ).bind(taskId, taskId).first();
  if (!workflow) return "Workflow belum dibuat untuk tugas ini. Gunakan /orchestrate <id> setelah AI Manager aktif.";
  const rows = await env.DB.prepare(
    "SELECT wrt.task_role, wrt.step_order, t.id, t.title, t.status, t.assigned_agent_id, a.name AS agent_name FROM workflow_run_tasks wrt JOIN tasks t ON t.id = wrt.task_id LEFT JOIN agents a ON a.id = t.assigned_agent_id WHERE wrt.workflow_id = ? ORDER BY wrt.step_order"
  ).bind(workflow.id).all();
  const lines = (rows.results || []).map(x => (x.task_role === "ROOT" ? "ROOT" : "Langkah " + x.step_order) + " · " + x.status + (x.agent_name ? " · " + x.agent_name : "") + "\n" + shortId(x.id) + " " + x.title);
  const done = (rows.results || []).filter(x => x.task_role === "SUBTASK" && x.status === "COMPLETED").length;
  const total = (rows.results || []).filter(x => x.task_role === "SUBTASK").length;
  return "🧭 WORKFLOW " + shortId(workflow.id) + "\nStatus: " + workflow.status + "\nProgress: " + done + "/" + total + " sub-tugas selesai\nWorkspace: " + workflow.workspace + "\n\n" + lines.join("\n\n");
}

async function orchestrateTask(env, chatId, short) {
  if (!env.AI_API_KEY || !env.AI_MODEL) return "AI Manager belum dikonfigurasi. Tidak ada API dipanggil.";
  const executionMode = (env.AI_EXECUTION_MODE || "disabled").toLowerCase();
  if (executionMode !== "free" && executionMode !== "paid") return "AI Manager belum aktif. Eksekusi AI masih OFF dan tidak ada API dipanggil.";
  const blocked = executionMode === "free" ? freeProviderConfigurationError(env) : paidProviderConfigurationError(env);
  if (blocked) return blocked;
  const rows = await env.DB.prepare(
    "SELECT id, workspace, title, instruction, status, parent_task_id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2"
  ).bind(String(chatId), short + "%").all();
  if (!rows.results?.length) return "Tugas tidak ditemukan.";
  if (rows.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas.";
  const parent = rows.results[0];
  if (parent.parent_task_id) return "Orchestrasi hanya dapat dimulai dari tugas root, bukan sub-tugas.";
  if (!["CREATED", "READY", "REVISION"].includes(parent.status)) return "Rencana hanya dapat dibuat untuk tugas berstatus CREATED, READY, atau REVISION.";
  const existing = await env.DB.prepare("SELECT COUNT(*) AS total FROM tasks WHERE parent_task_id = ?").bind(parent.id).first();
  if (Number(existing?.total || 0) > 0) return "Tugas ini sudah memiliki sub-tugas. Gunakan /tasks untuk melihatnya; rencana tidak dibuat ulang agar tidak menggandakan pekerjaan.";
  const planTask = {
    workspace: parent.workspace,
    instruction: "Buat rencana kerja untuk tugas berikut. Kembalikan JSON valid saja dengan bentuk {\"steps\":[{\"title\":\"...\",\"instruction\":\"...\",\"specialist\":\"...\",\"acceptance_criteria\":[\"...\"]}]}. Buat 2 sampai 5 langkah berurutan, setiap langkah harus bisa dikerjakan mandiri dan memiliki kriteria penerimaan. specialist harus salah satu dari: research-analyst, platform-engineer, prb-operations, prb-marketing, prb-product-growth, prb-customer-insight, shared-finance, nara-script, nara-production, nara-distribution. Jangan membuat langkah yang memerlukan tindakan eksternal otomatis, publikasi, transaksi, atau pengeluaran uang. Tugas induk: " + parent.title + "\nInstruksi lengkap: " + parent.instruction,
    agent_name: "AI Manager",
    role: "Orchestrator",
    description: "Memecah tugas menjadi rencana kerja terukur.",
    agent_instructions: "Return JSON only. Do not invent facts. Keep steps sequential and within workspace scope.",
    output_format: "json"
  };
  if (executionMode === "paid" && String(env.AI_PROVIDER || "").toLowerCase() === "openai") {
    const blocked = await openAIBudgetPreflight(env, planTask);
    if (blocked) return blocked;
  }
  let output;
  try { output = await callAIProvider(env, planTask); }
  catch (error) { return "AI Manager gagal menyusun rencana: " + String(error?.message || error).slice(0, 500) + ". Belum ada sub-tugas dibuat."; }
  if (output.provider === "openai") {
    const estimatedCost = estimateOpenAICostUsd(output.model, output.inputTokens, output.outputTokens);
    await env.DB.prepare(
      "INSERT INTO provider_usage (id, task_id, run_id, workspace, provider, model, input_tokens, output_tokens, estimated_cost_usd, usage_status) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, 'RECORDED')"
    ).bind(crypto.randomUUID(), parent.id, parent.workspace, output.provider, output.model, output.inputTokens, output.outputTokens, estimatedCost).run();
  }
  let parsed;
  try { parsed = JSON.parse(output.result); } catch { return "AI Manager mengembalikan format bukan JSON valid. Tidak ada sub-tugas dibuat."; }
  const steps = parsed?.steps;
  const allowed = new Set(["research-analyst","platform-engineer","prb-operations","prb-marketing","prb-product-growth","prb-customer-insight","shared-finance","nara-script","nara-production","nara-distribution"]);
  if (!Array.isArray(steps) || steps.length < 2 || steps.length > 5 || steps.some(s => !s || typeof s.title !== "string" || !s.title.trim() || s.title.length > 120 || typeof s.instruction !== "string" || !s.instruction.trim() || s.instruction.length > 1800 || !allowed.has(s.specialist) || !Array.isArray(s.acceptance_criteria) || s.acceptance_criteria.length < 1 || s.acceptance_criteria.length > 5 || s.acceptance_criteria.some(c => typeof c !== "string" || !c.trim() || c.length > 250))) {
    return "Rencana AI Manager tidak lolos validasi struktur, spesialisasi, atau kriteria. Tidak ada sub-tugas dibuat.";
  }
  const workspaceAllowed = parent.workspace === "PRB" ? new Set(["research-analyst","prb-operations","prb-marketing","prb-product-growth","prb-customer-insight","shared-finance"]) : parent.workspace === "NARA" ? new Set(["research-analyst","nara-script","nara-production","nara-distribution","shared-finance"]) : allowed;
  if (steps.some(step => !workspaceAllowed.has(step.specialist))) return "Rencana melanggar batas spesialisasi workspace. Tidak ada sub-tugas dibuat.";
  const uniqueAgents = [...new Set(steps.map(step => step.specialist))];
  const activeAgents = await env.DB.prepare(
    "SELECT id FROM agents WHERE status = 'ACTIVE' AND id IN (" + uniqueAgents.map(() => "?").join(",") + ")"
  ).bind(...uniqueAgents).all();
  if ((activeAgents.results || []).length !== uniqueAgents.length) {
    return "Rencana ditolak: satu atau lebih Agent yang dipilih tidak terdaftar aktif. Tidak ada sub-tugas dibuat.";
  }

  const workflowId = crypto.randomUUID();
  const subtaskIds = steps.map(() => crypto.randomUUID());
  const statements = steps.map((step, index) =>
    env.DB.prepare("INSERT INTO tasks (id, workspace, title, instruction, owner_chat_id, source, parent_task_id, plan_order, task_kind, acceptance_criteria, assigned_agent_id) VALUES (?, ?, ?, ?, ?, 'AI_MANAGER_PLAN', ?, ?, 'SUBTASK', ?, ?)")
      .bind(subtaskIds[index], parent.workspace, step.title.trim(), step.instruction.trim(), String(chatId), parent.id, index + 1, JSON.stringify(step.acceptance_criteria), step.specialist)
  );

  statements.push(
    env.DB.prepare("INSERT INTO workflow_runs (id, root_task_id, workspace, status, created_by, plan_version, metadata_json) VALUES (?, ?, ?, 'PLANNED', 'AI_MANAGER', 1, ?)")
      .bind(workflowId, parent.id, parent.workspace, JSON.stringify({provider:output.provider,model:output.model,subtask_count:steps.length})),
    env.DB.prepare("INSERT INTO workflow_run_tasks (workflow_id, task_id, task_role, step_order) VALUES (?, ?, 'ROOT', 0)")
      .bind(workflowId, parent.id)
  );

  for (let index = 0; index < steps.length; index++) {
    statements.push(
      env.DB.prepare("INSERT INTO workflow_run_tasks (workflow_id, task_id, task_role, step_order) VALUES (?, ?, 'SUBTASK', ?)")
        .bind(workflowId, subtaskIds[index], index + 1),
      env.DB.prepare("INSERT INTO task_assignment_events (id, task_id, previous_agent_id, new_agent_id, actor_type, actor_id, reason) VALUES (?, ?, NULL, ?, 'AI_MANAGER', 'AI_MANAGER', 'Initial specialist assignment from validated orchestration plan')")
        .bind(crypto.randomUUID(), subtaskIds[index], steps[index].specialist),
      env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'TASK_ADDED', 'AI_MANAGER', 'AI_MANAGER', ?)")
        .bind(crypto.randomUUID(), workflowId, JSON.stringify({task_id:subtaskIds[index],step_order:index+1,specialist:steps[index].specialist}))
    );
    if (index > 0) {
      statements.push(
        env.DB.prepare("INSERT INTO task_dependencies (id, workflow_id, task_id, depends_on_task_id, dependency_type, created_by) VALUES (?, ?, ?, ?, 'FINISH_TO_START', 'AI_MANAGER')")
          .bind(crypto.randomUUID(), workflowId, subtaskIds[index], subtaskIds[index-1]),
        env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'DEPENDENCY_ADDED', 'AI_MANAGER', 'AI_MANAGER', ?)")
          .bind(crypto.randomUUID(), workflowId, JSON.stringify({task_id:subtaskIds[index],depends_on_task_id:subtaskIds[index-1],type:"FINISH_TO_START"}))
      );
    }
  }
  statements.push(
    env.DB.prepare("UPDATE workflow_runs SET status = 'READY', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status = 'PLANNED'")
      .bind(workflowId),
    env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'CREATED', 'AI_MANAGER', 'AI_MANAGER', ?)")
      .bind(crypto.randomUUID(), workflowId, JSON.stringify({root_task_id:parent.id,plan_version:1})),
    env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'PLAN_UPDATED', 'AI_MANAGER', 'AI_MANAGER', ?)")
      .bind(crypto.randomUUID(), workflowId, JSON.stringify({subtasks:steps.length,provider:output.provider,model:output.model})),
    env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'READY', 'SYSTEM', 'SYSTEM', '{}')")
      .bind(crypto.randomUUID(), workflowId),
    env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'ORCHESTRATION_PLAN_CREATED', 'AI_MANAGER', ?)")
      .bind(crypto.randomUUID(), parent.id, JSON.stringify({workflow_id:workflowId,subtasks:steps.length,provider:output.provider,model:output.model}))
  );
  await env.DB.batch(statements);
  return "🧭 AI MANAGER: WORKFLOW SIAP\nWorkflow: " + shortId(workflowId) + "\nTugas induk: " + shortId(parent.id) + "\nSub-tugas: " + steps.length + "\nStatus: READY\n\n" + steps.map((step,i) => (i+1) + ". " + step.title + "\n   Spesialis: " + step.specialist + (i ? "\n   Menunggu langkah " + i : "\n   Siap didispatch") + "\n   Kriteria: " + step.acceptance_criteria.join("; ")).join("\n\n") + "\n\nGunakan /workflow " + shortId(parent.id) + " untuk memantau. Dispatch langkah pertama dahulu. Langkah berikutnya otomatis tetap terkunci sampai langkah sebelumnya disetujui Owner.";
}

export async function dispatchTask(env, chatId, short) {
  const matches = await env.DB.prepare(
    "SELECT id, workspace, instruction, status, assigned_agent_id FROM tasks WHERE owner_chat_id = ? AND id LIKE ? LIMIT 2"
  ).bind(String(chatId), `${short}%`).all();
  if (!matches.results?.length) return "Tugas tidak ditemukan. Gunakan /tasks untuk melihat ID.";
  if (matches.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas. Gunakan lebih banyak karakter ID.";
  const task = matches.results[0];
  if (!["CREATED", "READY", "REVISION"].includes(task.status)) {
    return `Tugas ${shortId(task.id)} berstatus ${task.status} dan tidak bisa didispatch.`;
  }
  const guard = await workflowGuard(env, task.id);
  if (!guard.ok) return "⛔ DISPATCH DIBLOKIR\n" + guard.message;
  if (guard.workflow && task.status === "READY") {
    return "Tugas workflow ini sudah didispatch. Jalankan /execute setelah semua prasyarat selesai, atau gunakan /workflow untuk memeriksa status.";
  }
  const agentId = task.assigned_agent_id || chooseAgent(task.workspace, task.instruction);
  const agent = await env.DB.prepare(
    "SELECT id, name FROM agents WHERE id = ? AND status = 'ACTIVE'"
  ).bind(agentId).first();
  if (!agent) return "Agent tujuan tidak tersedia atau sedang tidak aktif.";

  const statements = [
    env.DB.prepare("UPDATE tasks SET assigned_agent_id = ?, status = 'READY', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND owner_chat_id = ?")
      .bind(agent.id, task.id, String(chatId)),
    env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'TASK_DISPATCHED', 'OWNER', ?)")
      .bind(crypto.randomUUID(), task.id, JSON.stringify({agent_id:agent.id,workflow_id:guard.workflow?.workflow_id || null})),
  ];
  if (task.assigned_agent_id !== agent.id) {
    statements.push(env.DB.prepare("INSERT INTO task_assignment_events (id, task_id, previous_agent_id, new_agent_id, actor_type, actor_id, reason) VALUES (?, ?, ?, ?, 'OWNER', ?, 'Owner dispatched task to selected active Agent')")
      .bind(crypto.randomUUID(), task.id, task.assigned_agent_id || null, agent.id, String(chatId)));
  }
  if (guard.workflow) {
    if (guard.workflow.workflow_status === "READY") {
      statements.push(
        env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'STARTED', 'OWNER', ?, ?)")
          .bind(crypto.randomUUID(), guard.workflow.workflow_id, String(chatId), JSON.stringify({first_task_id:task.id})),
        env.DB.prepare("UPDATE workflow_runs SET status = 'RUNNING', started_at = COALESCE(started_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status = 'READY'")
          .bind(guard.workflow.workflow_id)
      );
    }
    statements.push(
      env.DB.prepare("INSERT INTO workflow_events (id, workflow_id, event_type, actor_type, actor_id, details_json) VALUES (?, ?, 'TASK_DISPATCHED', 'OWNER', ?, ?)")
        .bind(crypto.randomUUID(), guard.workflow.workflow_id, String(chatId), JSON.stringify({task_id:task.id,agent_id:agent.id}))
    );
  }
  await env.DB.batch(statements);
  return `📨 Tugas ${shortId(task.id)} diarahkan ke ${agent.name}.\nStatus: READY\n` +
    (guard.workflow ? "Workflow: " + shortId(guard.workflow.workflow_id) + "\nDependency: terpenuhi.\n" : "") +
    "\nCatatan: ini baru penugasan/routing. Agent belum menjalankan pekerjaan secara otomatis.";
}


export function freeProviderConfigurationError(env) {
  const provider = String(env.AI_PROVIDER || "").toLowerCase();
  const mode = String(env.AI_API_MODE || "chat_completions").toLowerCase();
  const rawUrl = String(env.AI_API_URL || "");
  if (provider !== "groq-compatible" || String(env.AI_MODEL || "") !== "openai/gpt-oss-20b" || mode !== "chat_completions") {
    return "COST CONTROLLER: mode gratis hanya mengizinkan Groq Free; hanya mengizinkan chat_completions; hanya openai/gpt-oss-20b yang diizinkan. Tidak ada API dipanggil.";
  }
  let endpoint;
  try { endpoint = new URL(rawUrl); } catch {
    return "COST CONTROLLER: URL endpoint Groq tidak valid. Tidak ada API dipanggil.";
  }
  if (endpoint.protocol !== "https:" || endpoint.hostname !== "api.groq.com" ||
      endpoint.pathname !== "/openai/v1/chat/completions" || endpoint.search || endpoint.hash ||
      endpoint.username || endpoint.password) {
    return "COST CONTROLLER: mode gratis hanya mengizinkan endpoint chat completions resmi Groq melalui HTTPS tanpa parameter tambahan. Tidak ada API dipanggil.";
  }
  return null;
}

export function paidProviderConfigurationError(env) {
  const provider = String(env.AI_PROVIDER || "").toLowerCase();
  const mode = String(env.AI_API_MODE || "").toLowerCase();
  const model = String(env.AI_MODEL || "");
  const rawUrl = String(env.AI_API_URL || "");
  if (provider !== "openai") return "COST CONTROLLER: mode berbayar tahap awal hanya mengizinkan OpenAI.";
  if (model !== "gpt-6-luna") return "COST CONTROLLER: model OpenAI tahap awal hanya mengizinkan gpt-6-luna agar tarif dapat dihitung.";
  if (mode !== "responses") return "COST CONTROLLER: OpenAI harus menggunakan Responses API.";
  let endpoint;
  try { endpoint = new URL(rawUrl || "https://api.openai.com/v1/responses"); } catch {
    return "COST CONTROLLER: URL OpenAI tidak valid.";
  }
  if (endpoint.protocol !== "https:" || endpoint.hostname !== "api.openai.com" ||
      endpoint.pathname !== "/v1/responses" || endpoint.search || endpoint.hash ||
      endpoint.username || endpoint.password) {
    return "COST CONTROLLER: endpoint harus https://api.openai.com/v1/responses.";
  }
  return null;
}

const OPENAI_RATES_USD_PER_MILLION = { "gpt-6-luna": { input: 0.10, output: 0.50 } };

export function estimateOpenAICostUsd(model, inputTokens, outputTokens) {
  const rate = OPENAI_RATES_USD_PER_MILLION[model];
  if (!rate || inputTokens === null || inputTokens === undefined || outputTokens === null || outputTokens === undefined ||
      !Number.isFinite(Number(inputTokens)) || !Number.isFinite(Number(outputTokens)) ||
      Number(inputTokens) < 0 || Number(outputTokens) < 0) return null;
  return (Number(inputTokens) * rate.input + Number(outputTokens) * rate.output) / 1_000_000;
}

function estimateTaskTokens(task) {
  const system = [task.agent_name, task.role, task.description, task.agent_instructions || ""].join(" ");
  const user = [task.workspace, task.instruction].join(" ");
  // Conservative preflight: one token per character plus fixed prompt overhead.
  return system.length + user.length + 512;
}

async function openAIBudgetPreflight(env, task) {
  const policy = await env.DB.prepare("SELECT paid_execution_enabled, monthly_budget_usd FROM cost_policy WHERE id=1").first();
  const budget = Number(policy?.monthly_budget_usd || 0);
  if (!policy?.paid_execution_enabled || budget <= 0) return "COST CONTROLLER: OpenAI diblokir. Persetujuan berbayar dan budget positif belum diaktifkan.";
  const used = await env.DB.prepare("SELECT COUNT(*) AS calls, SUM(CASE WHEN estimated_cost_usd IS NULL THEN 1 ELSE 0 END) AS unpriced_calls, COALESCE(SUM(estimated_cost_usd),0) AS cost FROM provider_usage WHERE provider='openai' AND created_at >= strftime('%Y-%m-01T00:00:00Z','now')").first();
  const reserve = estimateOpenAICostUsd(env.AI_MODEL, estimateTaskTokens(task), 1200);
  if (reserve === null) return "COST CONTROLLER: estimasi biaya tidak tersedia. Eksekusi diblokir.";
  if (Number(used?.unpriced_calls || 0) > 0) return "COST CONTROLLER: ada request OpenAI sebelumnya tanpa token terukur. Eksekusi baru diblokir sampai biaya diverifikasi.";
  if (Number(used?.cost || 0) + reserve > budget) return "COST CONTROLLER: eksekusi diblokir. Estimasi biaya request akan melewati budget bulanan OpenAI. Tidak ada API dipanggil.";
  return null;
}

export function buildGroqChatRequest(task, model = "openai/gpt-oss-20b") {
  const system = `You are ${task.agent_name}, role: ${task.role}. ${task.description} Role instructions: ${task.agent_instructions || "Follow the task acceptance criteria and stay within your role."} Work only on the requested task. Be accurate, state assumptions, do not claim to have changed external systems or files. Provide a useful deliverable and next steps. You have no external tools in this run.`;
  const user = `Workspace: ${task.workspace}\nTask: ${task.instruction}`;
  const body = {
    model,
    messages: [{ role: "user", content: system + "\n\n" + user }],
    max_completion_tokens: 1200,
    temperature: 0.5,
  };
  if (task.output_format === "json") {
    body.response_format = {
      type: "json_schema",
      json_schema: {
        name: "ai_manager_task_plan",
        strict: true,
        schema: {
          type: "object",
          properties: {
            steps: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  instruction: { type: "string" },
                  specialist: { type: "string", enum: ["research-analyst", "platform-engineer", "prb-operations", "prb-marketing", "prb-product-growth", "prb-customer-insight", "shared-finance", "nara-script", "nara-production", "nara-distribution"] },
                  acceptance_criteria: { type: "array", minItems: 1, maxItems: 5, items: { type: "string" } }
                },
                required: ["title", "instruction", "specialist", "acceptance_criteria"],
                additionalProperties: false
              }
            }
          },
          required: ["steps"],
          additionalProperties: false
        }
      }
    };
  }
  return body;
}

async function callAIProvider(env, task) {
  const provider = (env.AI_PROVIDER || "unconfigured").toLowerCase();
  const mode = (env.AI_API_MODE || (provider === "openai" ? "responses" : "chat_completions")).toLowerCase();
  const model = env.AI_MODEL;
  const apiUrl = env.AI_API_URL || (provider === "openai"
    ? "https://api.openai.com/v1/responses"
    : "");
  if (!apiUrl) throw new Error("AI_API_URL belum dikonfigurasi untuk provider ini.");

  const system = `You are ${task.agent_name}, role: ${task.role}. ${task.description} Role instructions: ${task.agent_instructions || "Follow the task acceptance criteria and stay within your role."} Work only on the requested task. Be accurate, state assumptions, do not claim to have changed external systems or files. Provide a useful deliverable and next steps. You have no external tools in this run.`;
  const user = `Workspace: ${task.workspace}\nTask: ${task.instruction}`;
  const body = mode === "responses"
    ? {
        model,
        instructions: system,
        input: [{ role: "user", content: user }],
        max_output_tokens: 1200,
        store: false,
      }
    : provider === "groq-compatible"
      ? buildGroqChatRequest(task, model)
      : {
          model,
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
          max_completion_tokens: 1200,
          temperature: 0.5,
        };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  let response;
  try {
    response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "authorization": `Bearer ${env.AI_API_KEY}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 700);
    throw new Error(`AI provider HTTP ${response.status}: ${detail}`);
  }
  const data = await response.json();
  const result = mode === "responses"
    ? (data?.output_text || (data?.output || []).flatMap(item => item.content || []).filter(part => part.type === "output_text").map(part => part.text).join("\n"))
    : data?.choices?.[0]?.message?.content;
  if (typeof result !== "string" || !result.trim()) {
    throw new Error("Provider returned no text result or used an unsupported response format.");
  }
  const usage = data.usage || {};
  return {
    result,
    model,
    provider,
    inputTokens: usage.input_tokens ?? usage.prompt_tokens ?? null,
    outputTokens: usage.output_tokens ?? usage.completion_tokens ?? null,
  };
}

export async function executeTask(env, chatId, short) {
  if (!env.AI_API_KEY || !env.AI_MODEL) {
    return "⚙️ Mesin eksekusi siap, tetapi provider AI belum dikonfigurasi. Belum ada API yang dipanggil dan tidak ada biaya API. Kita tetap di mode Rp0 sampai Owner menyetujui upgrade.";
  }

  const policy = await env.DB.prepare("SELECT paid_execution_enabled, monthly_budget_usd FROM cost_policy WHERE id=1").first();
  const executionMode = (env.AI_EXECUTION_MODE || "disabled").toLowerCase();
  if (executionMode === "paid" && (!policy?.paid_execution_enabled || Number(policy?.monthly_budget_usd || 0) <= 0)) return "COST CONTROLLER: eksekusi diblokir. Persetujuan berbayar belum aktif dan budget masih $0. Tidak ada API dipanggil.";
  if (executionMode !== "free" && executionMode !== "paid") return "COST CONTROLLER: eksekusi AI masih OFF. Tidak ada API dipanggil.";
  if (executionMode === "free") {
    const blocked = freeProviderConfigurationError(env);
    if (blocked) return blocked;
  } else if (executionMode === "paid") {
    const blocked = paidProviderConfigurationError(env);
    if (blocked) return blocked;
  }
  const matches = await env.DB.prepare(
    "SELECT t.id, t.workspace, t.title, t.instruction, t.status, t.assigned_agent_id, a.name AS agent_name, a.role, a.description, a.instructions AS agent_instructions FROM tasks t LEFT JOIN agents a ON a.id = t.assigned_agent_id WHERE t.owner_chat_id = ? AND t.id LIKE ? LIMIT 2"
  ).bind(String(chatId), `${short}%`).all();

  if (!matches.results?.length) return "Tugas tidak ditemukan. Gunakan /tasks.";
  if (matches.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa tugas. Gunakan lebih banyak karakter.";
  const task = matches.results[0];
  if (!["READY", "REVISION"].includes(task.status) || !task.assigned_agent_id) {
    return "Tugas belum siap dieksekusi. Jalankan /dispatch <id> terlebih dahulu.";
  }
  const workflowCheck = await workflowGuard(env, task.id);
  if (!workflowCheck.ok) return "⛔ EKSEKUSI DIBLOKIR\n" + workflowCheck.message;
  if (workflowCheck.workflow &&
      workflowCheck.workflow.workflow_status !== "RUNNING" &&
      !(workflowCheck.workflow.workflow_status === "READY" && task.status === "READY")) {
    return "⛔ EKSEKUSI DIBLOKIR\nWorkflow belum berstatus RUNNING. Dispatch tugas ini terlebih dahulu setelah Owner menyelesaikan gate sebelumnya.";
  }
  const provider = (env.AI_PROVIDER || "unconfigured").toLowerCase();
  if (executionMode === "paid" && provider === "openai") {
    const blocked = await openAIBudgetPreflight(env, task);
    if (blocked) return blocked;
  }

  const runId = crypto.randomUUID();
  const model = env.AI_MODEL;
  await env.DB.prepare(
    "INSERT INTO task_runs (id, task_id, agent_id, status, provider, model) VALUES (?, ?, ?, 'RUNNING', ?, ?)"
  ).bind(runId, task.id, task.assigned_agent_id, provider, model).run();
  await env.DB.prepare(
    "UPDATE tasks SET status = 'IN_PROGRESS', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
  ).bind(task.id).run();
  await env.DB.prepare(
    "INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'EXECUTION_STARTED', ?, ?)"
  ).bind(crypto.randomUUID(), task.id, task.agent_name, `run=${runId}; provider=${provider}; model=${model}`).run();

  try {
    const output = await callAIProvider(env, task);
    await env.DB.prepare(
      "UPDATE task_runs SET status = 'SUCCEEDED', result = ?, input_tokens = ?, output_tokens = ?, completed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
    ).bind(output.result, output.inputTokens, output.outputTokens, runId).run();
    const estimatedCost = output.provider === "openai"
      ? estimateOpenAICostUsd(output.model, output.inputTokens, output.outputTokens)
      : null;
    await env.DB.prepare(
      "INSERT INTO provider_usage (id, task_id, run_id, workspace, provider, model, input_tokens, output_tokens, estimated_cost_usd, usage_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'RECORDED')"
    ).bind(crypto.randomUUID(), task.id, runId, task.workspace, output.provider, output.model, output.inputTokens, output.outputTokens, estimatedCost).run();
    await env.DB.prepare(
      "UPDATE tasks SET status = 'WAITING_INPUT', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
    ).bind(task.id).run();
    await env.DB.prepare(
      "INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'EXECUTION_SUCCEEDED', ?, ?)"
    ).bind(crypto.randomUUID(), task.id, task.agent_name, `run=${runId}; provider=${output.provider}; model=${output.model}`).run();
    await recordWorkflowWaitingOwner(env, task.id);
    return `🟡 Eksekusi tugas ${shortId(task.id)} berhasil oleh ${task.agent_name}, tetapi menunggu pemeriksaan Owner.\nStatus: WAITING_INPUT\nProvider: ${output.provider}\nModel: ${output.model}\n\nHASIL:\n${output.result.slice(0, 3000)}\n\nJalankan /criteria dan /review sebelum tugas dinyatakan selesai.`;
  } catch (error) {
    console.error("AI execution failed:", error);
    const message = String(error?.message || error).slice(0, 900);
    await env.DB.prepare(
      "UPDATE task_runs SET status = 'FAILED', error_message = ?, completed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
    ).bind(message, runId).run();
    await env.DB.prepare(
      "UPDATE tasks SET status = 'FAILED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
    ).bind(task.id).run();
    await env.DB.prepare(
      "INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'EXECUTION_FAILED', 'SYSTEM', ?)"
    ).bind(crypto.randomUUID(), task.id, `run=${runId}; ${message}`).run();
    await recordWorkflowTaskFailure(env, task.id, message);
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
  const provider = env.AI_PROVIDER || "belum dipilih";
  const model = env.AI_MODEL || "belum dipilih";
  const mode = env.AI_API_MODE || "otomatis";
  const configured = Boolean(env.AI_API_KEY && env.AI_MODEL && env.AI_PROVIDER && env.AI_API_URL);
  return [
    "🔌 AI PROVIDER STATUS",
    `Provider: ${provider}`,
    `Model: ${model}`,
    `API mode: ${mode}`,
    `Credentials: ${configured ? "TERKONFIGURASI" : "BELUM TERKONFIGURASI"}`,
    "OpenAI Responses API tersedia pada mode berbayar dengan model gpt-6-luna; eksekusi tetap OFF sampai Owner mengaktifkan mode dan cost_policy.",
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


function scheduleHelpText() {
  return [
    "SCHEDULER OWNER CONTROLS",
    "/schedule list",
    "/schedule add <HQ|PRB|NARA> <interval_minutes> <instruksi>",
    "/schedule enable <id>",
    "/schedule pause <id>",
    "",
    "Jadwal baru selalu PAUSED. Interval 5-10080 menit dan kelipatan 5.",
    "Jadwal hanya membuat task CREATED. Tidak menjalankan AI Agent."
  ].join("\n");
}


const TOOL_SCOPE_RANK = Object.freeze({ READ: 1, DRAFT: 2, EXECUTE_INTERNAL: 3, EXTERNAL_ACTION: 4 });

export async function resolveAgentTools(env, agentId, workspace) {
  const agent = await env.DB.prepare("SELECT id,status,workspaces,permission_scope FROM agents WHERE id=? LIMIT 1").bind(agentId).first();
  if (!agent || agent.status !== "ACTIVE") return { agent_id: agentId, allowed: [], blocked: ["Agent is missing or inactive."] };
  let workspaces = [];
  try { workspaces = JSON.parse(agent.workspaces || "[]"); } catch {}
  if (!workspaces.includes(workspace)) return { agent_id: agentId, allowed: [], blocked: ["Agent is not authorized for this workspace."] };
  const rows = await env.DB.prepare("SELECT t.id,t.slug,t.name,t.description,t.handler_key,t.execution_mode,t.required_scope,t.approval_required,t.status,t.input_schema_json,t.output_schema_json,a.id AS assignment_id,a.status AS assignment_status FROM agent_tool_assignments a JOIN runtime_tools t ON t.id=a.tool_id WHERE a.agent_id=? ORDER BY t.slug").bind(agentId).all();
  const allowed = [];
  const blocked = [];
  for (const tool of rows.results || []) {
    if (tool.assignment_status !== "ACTIVE" || tool.status !== "ACTIVE") continue;
    if (tool.execution_mode === "EXTERNAL_ACTION" || tool.required_scope === "EXTERNAL_ACTION" || tool.handler_key === "DISABLED") {
      blocked.push(tool.slug + ": external actions are disabled.");
      continue;
    }
    if (tool.approval_required) {
      blocked.push(tool.slug + ": explicit Owner approval is not implemented.");
      continue;
    }
    if ((TOOL_SCOPE_RANK[agent.permission_scope] || 0) < (TOOL_SCOPE_RANK[tool.required_scope] || 99)) {
      blocked.push(tool.slug + ": Agent permission scope is insufficient.");
      continue;
    }
    allowed.push({ id:tool.id, slug:tool.slug, name:tool.name, description:tool.description, handler_key:tool.handler_key, execution_mode:tool.execution_mode, input_schema_json:tool.input_schema_json, output_schema_json:tool.output_schema_json, assignment_id:tool.assignment_id });
  }
  return { agent_id:agentId, allowed, blocked };
}


function validateToolInput(schema, value, path = "input") {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return "Tool schema is invalid.";
  if (schema.type === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value)) return path + " must be an object.";
    for (const key of schema.required || []) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) return path + "." + key + " is required.";
    }
    for (const [key, item] of Object.entries(value)) {
      const property = schema.properties?.[key];
      if (!property) {
        if (schema.additionalProperties === false) return path + "." + key + " is not allowed.";
        continue;
      }
      const error = validateToolInput(property, item, path + "." + key);
      if (error) return error;
    }
    return null;
  }
  if (schema.type === "string") {
    if (typeof value !== "string") return path + " must be a string.";
    if (schema.maxLength !== undefined && value.length > schema.maxLength) return path + " is too long.";
    if (schema.enum && !schema.enum.includes(value)) return path + " is not an allowed value.";
    return null;
  }
  if (schema.type === "integer") {
    if (!Number.isInteger(value)) return path + " must be an integer.";
    if (schema.minimum !== undefined && value < schema.minimum) return path + " is below the minimum.";
    if (schema.maximum !== undefined && value > schema.maximum) return path + " exceeds the maximum.";
    return null;
  }
  if (schema.type === "number") return typeof value === "number" && Number.isFinite(value) ? null : path + " must be a number.";
  if (schema.type === "boolean") return typeof value === "boolean" ? null : path + " must be a boolean.";
  return null;
}

export async function getAgentToolDefinitions(env, agentId, workspace) {
  const resolved = await resolveAgentTools(env, agentId, workspace);
  return resolved.allowed.map(tool => {
    let parameters = {};
    try { parameters = JSON.parse(tool.input_schema_json || "{}"); } catch {}
    return {
      name: tool.slug,
      description: tool.description,
      parameters,
      tool_id: tool.id,
      assignment_id: tool.assignment_id,
      handler_key: tool.handler_key
    };
  });
}

export async function executeAgentTool(env, context, toolName, input = {}) {
  const agentId = String(context?.agentId || "");
  const workspace = String(context?.workspace || "").toUpperCase();
  const ownerChatId = String(context?.ownerChatId || "");
  if (!agentId || !["HQ", "PRB", "NARA"].includes(workspace) || !ownerChatId) {
    return { ok: false, error: "Agent execution context is incomplete." };
  }

  const resolved = await resolveAgentTools(env, agentId, workspace);
  const tool = resolved.allowed.find(item => item.slug === toolName);
  if (!tool) return { ok: false, error: "Tool is not assigned, active, or permitted for this Agent and workspace." };

  let schema = {};
  try { schema = JSON.parse(tool.input_schema_json || "{}"); } catch {
    return { ok: false, error: "Tool input schema is invalid." };
  }
  const validationError = validateToolInput(schema, input);
  if (validationError) return { ok: false, error: validationError };

  const targetTaskId = typeof input.task_id === "string" ? input.task_id : (context.taskId || null);
  const startedAt = new Date().toISOString();
  let result;
  let status = "SUCCEEDED";
  let errorMessage = "";
  try {
    switch (tool.handler_key) {
      case "TASK_READ": {
        const task = await env.DB.prepare(
          "SELECT id,workspace,title,instruction,status,priority,assigned_agent_id,created_at,updated_at FROM tasks WHERE id=? AND workspace=? AND owner_chat_id=? LIMIT 1"
        ).bind(input.task_id, workspace, ownerChatId).first();
        if (!task) throw new Error("Task not found in the Agent workspace.");
        result = { task };
        break;
      }
      case "TASK_LIST": {
        if (input.workspace && input.workspace !== workspace) throw new Error("Cross-workspace task access is denied.");
        const limit = Math.max(1, Math.min(20, Number(input.limit || 10)));
        const rows = await env.DB.prepare(
          "SELECT id,title,status,priority,assigned_agent_id,created_at,updated_at FROM tasks WHERE owner_chat_id=? AND workspace=? ORDER BY created_at DESC LIMIT ?"
        ).bind(ownerChatId, workspace, limit).all();
        result = { tasks: rows.results || [] };
        break;
      }
      case "WORKFLOW_STATUS": {
        const task = await env.DB.prepare(
          "SELECT id FROM tasks WHERE id=? AND workspace=? AND owner_chat_id=? LIMIT 1"
        ).bind(input.task_id, workspace, ownerChatId).first();
        if (!task) throw new Error("Task not found in the Agent workspace.");
        const workflow = await env.DB.prepare(
          "SELECT w.id,w.root_task_id,w.workspace,w.status,w.created_at,w.updated_at FROM workflow_run_tasks wrt JOIN workflow_runs w ON w.id=wrt.workflow_id WHERE wrt.task_id=? AND w.workspace=? ORDER BY w.created_at DESC LIMIT 1"
        ).bind(task.id, workspace).first();
        if (!workflow) throw new Error("No workflow is associated with this task.");
        const steps = await env.DB.prepare(
          "SELECT t.id,t.title,t.status,wrt.step_order FROM workflow_run_tasks wrt JOIN tasks t ON t.id=wrt.task_id WHERE wrt.workflow_id=? ORDER BY wrt.step_order"
        ).bind(workflow.id).all();
        result = { workflow, steps: steps.results || [] };
        break;
      }
      case "ARTIFACT_LIST": {
        const task = await env.DB.prepare(
          "SELECT id FROM tasks WHERE id=? AND workspace=? AND owner_chat_id=? LIMIT 1"
        ).bind(input.task_id, workspace, ownerChatId).first();
        if (!task) throw new Error("Task not found in the Agent workspace.");
        const artifacts = await env.DB.prepare(
          "SELECT id,title,status,created_at,content_sha256 FROM task_artifacts WHERE task_id=? ORDER BY created_at DESC LIMIT 10"
        ).bind(task.id).all();
        result = { artifacts: artifacts.results || [] };
        break;
      }
      default:
        throw new Error("No runtime handler is implemented for this tool.");
    }
  } catch (error) {
    status = "FAILED";
    errorMessage = String(error?.message || error).slice(0, 1800);
    result = null;
  }

  const summary = result ? JSON.stringify(result).slice(0, 4000) : "";
  const executionId = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO tool_execution_records (id,task_id,agent_id,tool_id,assignment_id,status,actor_type,input_summary,output_summary,error_message,started_at,completed_at) VALUES (?,?,?,?,?,?,'AGENT',?,?,?,?,?)"
  ).bind(
    executionId, targetTaskId, agentId, tool.id, tool.assignment_id, status,
    JSON.stringify(input).slice(0, 2000), summary, errorMessage, startedAt, new Date().toISOString()
  ).run();

  if (status !== "SUCCEEDED") return { ok: false, executionId, error: errorMessage };
  return { ok: true, executionId, result };
}

async function toolsCommand(env, chatId, agentId = "") {
  if (!env.OWNER_CHAT_ID || String(chatId) !== String(env.OWNER_CHAT_ID)) return "Registry hanya dapat dilihat Owner setelah OWNER_CHAT_ID dikonfigurasi.";
  if (agentId) {
    const agent = await env.DB.prepare("SELECT id,name,status,permission_scope FROM agents WHERE id=? LIMIT 1").bind(agentId).first();
    if (!agent) return "Agent tidak ditemukan. Gunakan /agents untuk melihat ID.";
    const rows = await env.DB.prepare("SELECT t.slug,t.name,t.execution_mode,t.required_scope,t.status,a.status AS assignment_status,t.approval_required FROM agent_tool_assignments a JOIN runtime_tools t ON t.id=a.tool_id WHERE a.agent_id=? ORDER BY t.slug").bind(agentId).all();
    return "🧰 TOOL ACCESS · " + agent.name + "\nStatus Agent: " + agent.status + "\nScope: " + agent.permission_scope + "\n\n" +
      ((rows.results || []).map(t => t.slug + " · " + t.execution_mode + "\nGrant: " + t.assignment_status + " · Registry: " + t.status + (t.approval_required ? " · Approval required" : "")).join("\n\n") || "Belum ada assignment.") +
      "\n\nCatatan: grant bukan berarti tool sudah diekspos ke model atau dapat menjalankan aksi eksternal.";
  }
  const rows = await env.DB.prepare("SELECT slug,name,execution_mode,required_scope,status,approval_required FROM runtime_tools ORDER BY category,slug").all();
  return "🧰 RUNTIME TOOL REGISTRY\n\n" + (rows.results || []).map(t =>
    t.slug + " · " + t.status + "\n" + t.name + " [" + t.execution_mode + "/" + t.required_scope + "]" + (t.approval_required ? " · Owner approval required" : "")
  ).join("\n\n") + "\n\nDetail Agent: /tools <agent_id>. Tools belum otomatis dipanggil oleh AI.";
}

async function scheduleCommand(env, chatId, input) {
  if (!env.OWNER_CHAT_ID || String(chatId) !== String(env.OWNER_CHAT_ID)) return "Scheduler hanya tersedia untuk Owner setelah OWNER_CHAT_ID dikonfigurasi.";
  const parts = input.trim().split(/\s+/);
  const action = (parts.shift() || "help").toLowerCase();
  if (action === "help") return scheduleHelpText();
  if (action === "list") {
    const rows = await env.DB.prepare("SELECT id, workspace, interval_minutes, status, next_run_at, last_run_at FROM schedules WHERE owner_chat_id=? ORDER BY created_at DESC LIMIT 20").bind(String(chatId)).all();
    if (!rows.results?.length) return "Belum ada jadwal.\n" + scheduleHelpText();
    return "🗓️ JADWAL OWNER\n\n" + rows.results.map(s => shortId(s.id) + " · " + s.workspace + " · setiap " + s.interval_minutes + " menit\nStatus: " + s.status + "\nBerikutnya: " + s.next_run_at).join("\n\n");
  }
  if (action === "add") {
    const workspace = (parts.shift() || "").toUpperCase();
    const interval = Number(parts.shift());
    const instruction = parts.join(" ").trim();
    if (!["HQ", "PRB", "NARA"].includes(workspace) || !Number.isInteger(interval) || interval < 5 || interval > 10080 || interval % 5 !== 0 || !instruction || instruction.length > 4000) {
      return "Format: /schedule add <HQ|PRB|NARA> <interval_minutes> <instruksi>\nInterval 5-10080 menit, kelipatan 5.\n" + scheduleHelpText();
    }
    const id = crypto.randomUUID();
    const next = new Date(Date.now() + interval * 60000).toISOString();
    await env.DB.batch([
      env.DB.prepare("INSERT INTO schedules(id,owner_chat_id,workspace,instruction,interval_minutes,status,next_run_at) VALUES(?,?,?,?,?,'PAUSED',?)").bind(id,String(chatId),workspace,instruction,interval,next),
      env.DB.prepare("INSERT INTO schedule_events(id,schedule_id,event_type,actor_type,details_json) VALUES(?,?,'CREATED','OWNER',?)").bind(crypto.randomUUID(),id,JSON.stringify({interval_minutes:interval,workspace}))
    ]);
    return "✅ Jadwal dibuat dalam status PAUSED.\nID: " + id + "\nWorkspace: " + workspace + "\nInterval: " + interval + " menit\nAktifkan secara eksplisit dengan /schedule enable " + shortId(id) + ".";
  }
  if (action === "enable" || action === "pause") {
    const short = parts.shift();
    if (!short) return "Format: /schedule " + action + " <id>";
    const rows = await env.DB.prepare("SELECT id,status,interval_minutes FROM schedules WHERE owner_chat_id=? AND id LIKE ? LIMIT 2").bind(String(chatId),short + "%").all();
    if (!rows.results?.length) return "Jadwal tidak ditemukan.";
    if (rows.results.length > 1) return "ID terlalu pendek dan cocok dengan beberapa jadwal.";
    const schedule = rows.results[0];
    if (schedule.status === "COMPLETED") return "Jadwal sudah COMPLETED dan tidak dapat diubah.";
    const status = action === "enable" ? "ACTIVE" : "PAUSED";
    if (schedule.status === status) return "Jadwal sudah berstatus " + status + ".";
    const event = action === "enable" ? "ACTIVATED" : "PAUSED";
    const nextRun = action === "enable" ? new Date(Date.now() + schedule.interval_minutes * 60000).toISOString() : null;
    await env.DB.batch([
      env.DB.prepare("UPDATE schedules SET status=?, next_run_at=COALESCE(?,next_run_at), updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND owner_chat_id=?").bind(status,nextRun,schedule.id,String(chatId)),
      env.DB.prepare("INSERT INTO schedule_events(id,schedule_id,event_type,actor_type) VALUES(?,?,?,'OWNER')").bind(crypto.randomUUID(),schedule.id,event)
    ]);
    return (action === "enable" ? "▶️ Jadwal diaktifkan." : "⏸️ Jadwal dijeda.") + "\nID: " + shortId(schedule.id) + "\nStatus: " + status + "\nTask yang sudah dibuat tidak dihapus.";
  }
  return scheduleHelpText();
}

export async function runDueSchedules(env, now = new Date()) {
  if (env.SCHEDULER_ENABLED !== "true" || !env.DB) return { disabled: true, created: 0 };
  const due = await env.DB.prepare("SELECT id,owner_chat_id,workspace,instruction,interval_minutes,next_run_at FROM schedules WHERE status='ACTIVE' AND next_run_at<=? ORDER BY next_run_at LIMIT 10").bind(now.toISOString()).all();
  let created = 0;
  for (const schedule of due.results || []) {
    const taskId = crypto.randomUUID();
    const occurrenceId = crypto.randomUUID();
    const eventId = crypto.randomUUID();
    const scheduledFor = schedule.next_run_at;
    const nextRun = new Date(Date.parse(scheduledFor) + schedule.interval_minutes * 60000).toISOString();
    try {
      await env.DB.batch([
        env.DB.prepare("INSERT INTO tasks(id,workspace,title,instruction,owner_chat_id,source) VALUES(?,?,?,?,?,'SCHEDULER')").bind(taskId,schedule.workspace,schedule.instruction.replace(/\s+/g," ").slice(0,90),schedule.instruction,schedule.owner_chat_id),
        env.DB.prepare("INSERT INTO schedule_occurrences(id,schedule_id,task_id,scheduled_for) VALUES(?,?,?,?)").bind(occurrenceId,schedule.id,taskId,scheduledFor),
        env.DB.prepare("INSERT INTO task_events(id,task_id,event_type,actor,details) VALUES(?,?,'SCHEDULE_MATERIALIZED','SCHEDULER',?)").bind(crypto.randomUUID(),taskId,JSON.stringify({schedule_id:schedule.id,scheduled_for:scheduledFor})),
        env.DB.prepare("INSERT INTO schedule_events(id,schedule_id,event_type,actor_type,details_json) VALUES(?,?,'TASK_MATERIALIZED','SCHEDULER',?)").bind(eventId,schedule.id,JSON.stringify({task_id:taskId,scheduled_for:scheduledFor})),
        env.DB.prepare("UPDATE schedules SET last_run_at=?,next_run_at=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status='ACTIVE' AND next_run_at=?").bind(scheduledFor,nextRun,schedule.id,scheduledFor)
      ]);
      created++;
    } catch (error) {
      // Unique occurrence constraints make retries idempotent. A failed batch leaves no partial task.
      console.error("Schedule occurrence not materialized:", schedule.id, error);
    }
  }
  return { disabled: false, considered: due.results?.length || 0, created };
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
      case "/myid":
        reply = "Telegram ID akun ini: " + String(chatId) + "\nMasukkan angka ini sebagai GitHub Actions secret OWNER_USER_ID. Jangan kirim token atau API key ke chat.";
        break;
      case "/status":
        reply = "🟢 AI Operations HQ\n\nTelegram Gateway: ONLINE\nBackend: ONLINE\nDatabase D1: TERHUBUNG\nTask Manager: AKTIF\nAI execution: BELUM AKTIF\nQuality Control: BASELINE AKTIF (review owner diperlukan)";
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
      case "/orchestrate":
        reply = args ? await orchestrateTask(env, chatId, args.split(/\s+/)[0]) : "Format: /orchestrate <id>";
        break;
      case "/workflow":
        reply = args ? await workflowStatus(env, chatId, args.split(/\s+/)[0]) : "Format: /workflow <id>";
        break;
      case "/schedule":
        reply = await scheduleCommand(env, chatId, args);
        break;
      case "/tools":
        reply = await toolsCommand(env, chatId, args.trim());
        break;
      case "/dispatch":
        reply = args ? await dispatchTask(env, chatId, args.split(/\s+/)[0]) : "Format: /dispatch <id>";
        break;
      case "/execute":
        reply = args ? await executeTask(env, chatId, args.split(/\s+/)[0]) : "Format: /execute <id>";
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


const DASHBOARD_ORIGIN = "https://barokah-star.github.io";

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function hex(bytes) {
  return [...new Uint8Array(bytes)].map(x => x.toString(16).padStart(2, "0")).join("");
}

async function hmacSha256(keyBytes, message) {
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
}

export async function validateTelegramInitData(initData, env, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!initData || !env.BOT_TOKEN || !env.OWNER_USER_ID) return { ok: false, reason: "missing_configuration" };
  if (initData.length > 8192) return { ok: false, reason: "oversized" };
  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash");
  const authDate = Number(params.get("auth_date"));
  const userRaw = params.get("user");
  if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash) || !Number.isFinite(authDate) || !userRaw) {
    return { ok: false, reason: "malformed" };
  }
  if (authDate > nowSeconds + 60 || nowSeconds - authDate > 3600) return { ok: false, reason: "expired" };
  let user;
  try { user = JSON.parse(userRaw); } catch { return { ok: false, reason: "invalid_user" }; }
  if (!user?.id || String(user.id) !== String(env.OWNER_USER_ID)) return { ok: false, reason: "not_owner" };
  params.delete("hash");
  params.delete("signature");
  const checkString = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => k + "=" + v).join("\n");
  const secretKey = await hmacSha256(new TextEncoder().encode("WebAppData"), env.BOT_TOKEN);
  const expectedHash = hex(await hmacSha256(secretKey, checkString));
  if (!constantTimeEqual(expectedHash, receivedHash.toLowerCase())) return { ok: false, reason: "bad_signature" };
  return { ok: true, user: { id: String(user.id), first_name: String(user.first_name || "Owner") } };
}

function apiJson(data, status = 200, origin = DASHBOARD_ORIGIN) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": origin, "vary": "Origin" },
  });
}

async function handleDashboardApi(request, env, url) {
  const origin = request.headers.get("Origin") || "";
  if (origin !== DASHBOARD_ORIGIN) return new Response("Forbidden origin", { status: 403 });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
    "access-control-allow-origin": DASHBOARD_ORIGIN,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, x-telegram-init-data",
    "access-control-max-age": "600",
    "vary": "Origin",
  }});
  if (!["GET", "POST"].includes(request.method)) return apiJson({ error: "method_not_allowed" }, 405);
  const auth = await validateTelegramInitData(request.headers.get("X-Telegram-Init-Data") || "", env);
  if (!auth.ok) return apiJson({ error: "unauthorized", reason: auth.reason }, 401);
  if (!env.DB || !env.OWNER_CHAT_ID) return apiJson({ error: "dashboard_not_configured" }, 503);

  if (request.method === "GET" && url.pathname === "/api/session") {
    return apiJson({ ok: true, owner: auth.user, service: "AI Operations HQ", database: "connected" });
  }
  if (request.method === "GET" && url.pathname === "/api/trading/market") {
    const symbol = String(url.searchParams.get("symbol") || "BTCIDR").toUpperCase();
    if (symbol !== "BTCIDR") return apiJson({ error: "unsupported_symbol", allowed: ["BTCIDR"] }, 400);
    const options = env.INDODAX_FETCH ? { fetchImpl: env.INDODAX_FETCH } : {};
    try {
      const [ticker, depth, trades] = await Promise.all([
        fetchIndodax24hTicker(symbol, options),
        fetchIndodaxDepth(symbol, { ...options, limit: 20 }),
        fetchIndodaxTrades(symbol, { ...options, limit: 20 }),
      ]);
      return apiJson({
        source: "INDODAX",
        symbol,
        fetched_at: new Date().toISOString(),
        ticker,
        order_book: depth,
        recent_trades: trades,
      });
    } catch (error) {
      const reason = String(error?.message || "market_data_unavailable").slice(0, 120);
      return apiJson({ error: "market_data_unavailable", reason, source: "INDODAX", symbol }, 502);
    }
  }
  if (request.method === "GET" && url.pathname === "/api/trading/status") {
    const state = await env.DB.prepare(
      "SELECT id, mode, connector_id, connector_status, live_enabled, updated_at FROM trading_workspace_state WHERE id='TRADING_AI'"
    ).first();
    if (!state) return apiJson({ error: "trading_workspace_not_initialized" }, 503);
    return apiJson({
      workspace: state.id,
      mode: state.mode,
      connector: { id: state.connector_id, status: state.connector_status },
      live: { enabled: state.live_enabled === 1 },
      updated_at: state.updated_at,
      account: { available: false, reason: "connector_not_configured" }
    });
  }
  if (request.method === "GET" && url.pathname === "/api/agents") {
    const rows = await env.DB.prepare("SELECT id, name, role, description, status, department, mission, permission_scope, kpis, character_id, character_name, character_visual_identity FROM agents ORDER BY character_name, name").all();
    return apiJson({ agents: rows.results || [] });
  }
  if (request.method === "GET" && url.pathname === "/api/tasks") {
    const limit = Math.max(1, Math.min(50, Number(url.searchParams.get("limit") || 20)));
    const rows = await env.DB.prepare("SELECT t.id, t.workspace, t.title, t.status, t.priority, t.created_at, t.updated_at, a.name AS agent_name FROM tasks t LEFT JOIN agents a ON a.id=t.assigned_agent_id WHERE t.owner_chat_id=? ORDER BY t.created_at DESC LIMIT ?").bind(String(env.OWNER_CHAT_ID), limit).all();
    return apiJson({ tasks: rows.results || [] });
  }
  if (request.method === "POST" && url.pathname === "/api/tasks") {
    let body;
    try { body = await request.json(); } catch { return apiJson({ error: "invalid_json" }, 400); }
    const instruction = String(body?.instruction || "").trim();
    const workspace = String(body?.workspace || "HQ").toUpperCase();
    if (!instruction || instruction.length > 4000) return apiJson({ error: "instruction_required_or_too_long" }, 400);
    if (!["HQ", "PRB", "NARA"].includes(workspace)) return apiJson({ error: "invalid_workspace" }, 400);
    const id = crypto.randomUUID();
    const title = instruction.replace(/\s+/g, " ").slice(0, 90);
    await env.DB.prepare("INSERT INTO tasks (id, workspace, title, instruction, owner_chat_id, source) VALUES (?, ?, ?, ?, ?, 'VIRTUAL_OFFICE')").bind(id, workspace, title, instruction, String(env.OWNER_CHAT_ID)).run();
    await env.DB.prepare("INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'TASK_CREATED', 'OWNER', 'Created from AI Virtual Office')").bind(crypto.randomUUID(), id).run();
    return apiJson({ ok: true, task: { id, workspace, title, status: "CREATED" } }, 201);
  }
  const detail = url.pathname.match(/^\/api\/tasks\/([a-f0-9-]{36})$/i);
  if (request.method === "GET" && detail) {
    const task = await env.DB.prepare("SELECT t.id, t.workspace, t.title, t.instruction, t.status, t.priority, t.created_at, t.updated_at, a.name AS agent_name FROM tasks t LEFT JOIN agents a ON a.id=t.assigned_agent_id WHERE t.owner_chat_id=? AND t.id=?").bind(String(env.OWNER_CHAT_ID), detail[1]).first();
    if (!task) return apiJson({ error: "not_found" }, 404);
    const runs = await env.DB.prepare("SELECT id, status, provider, model, result, error_message, started_at, completed_at FROM task_runs WHERE task_id=? ORDER BY started_at DESC LIMIT 5").bind(task.id).all();
    return apiJson({ task, runs: runs.results || [] });
  }
  return apiJson({ error: "not_found" }, 404);
}

export default {
  async scheduled(controller, env, ctx) {
    if (env.SCHEDULER_ENABLED !== "true") return;
    ctx.waitUntil(runDueSchedules(env, new Date(controller.scheduledTime || Date.now())));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") {
      return new Response(JSON.stringify({
        service: "AI Operations HQ Telegram Gateway",
        status: "online",
        database: env.DB ? "connected" : "not_configured"
      }), { headers: { "content-type": "application/json" } });
    }
    if (url.pathname.startsWith("/api/")) {
      try { return await handleDashboardApi(request, env, url); }
      catch (error) { console.error("Dashboard API error:", error); return apiJson({ error: "internal_error" }, 500); }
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
