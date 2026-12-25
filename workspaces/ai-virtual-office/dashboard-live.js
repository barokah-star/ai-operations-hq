const API_BASE = "https://ai-operations-hq.pksrbtbarokah.workers.dev";

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

export function summarizeDashboard(agents, tasks) {
  const agentRows = Array.isArray(agents) ? agents : [];
  const taskRows = Array.isArray(tasks) ? tasks : [];
  const activeAgents = agentRows.filter((agent) => agent.status === "ACTIVE").length;
  const completedTasks = taskRows.filter((task) => task.status === "COMPLETED").length;
  const openTasks = taskRows.length - completedTasks;
  const statusCounts = taskRows.reduce((counts, task) => {
    const status = String(task.status || "UNKNOWN");
    counts[status] = (counts[status] || 0) + 1;
    return counts;
  }, {});
  return {
    agentCount: agentRows.length,
    activeAgents,
    taskCount: taskRows.length,
    openTasks,
    completedTasks,
    statusCounts
  };
}

function sectionBody(title) {
  const heading = [...document.querySelectorAll(".sectionhead h2")]
    .find((node) => node.textContent.trim() === title);
  return heading?.parentElement?.nextElementSibling || null;
}

function metric(label, value, detail) {
  return '<div class="metric">' + escapeHtml(label) + '<strong>' +
    escapeHtml(value) + '</strong><small>' + escapeHtml(detail) + '</small></div>';
}

function agentRows(agents) {
  if (!agents.length) return '<p class="muted">Belum ada Agent di registry.</p>';
  return agents.map((agent) => {
    const status = String(agent.status || "UNKNOWN");
    const icon = status === "ACTIVE" ? "●" : "○";
    return '<div class="agent"><div class="avatar">🤖</div><div class="agent-info"><b>' +
      escapeHtml(agent.name || agent.id) + '</b><small>' +
      escapeHtml(agent.role || agent.department || "Agent") + ' · ' +
      escapeHtml(agent.id) + '</small></div><span class="status">' +
      icon + " " + escapeHtml(status) + '</span></div>';
  }).join("");
}

function taskRows(tasks) {
  if (!tasks.length) return '<p class="muted">Belum ada tugas yang tercatat pada daftar terbaru.</p>';
  return tasks.slice(0, 8).map((task) =>
    '<div class="task"><b>' + escapeHtml(task.title || "Tanpa judul") +
    '</b><small>' + escapeHtml(task.workspace || "HQ") + ' · ' +
    escapeHtml(task.status || "UNKNOWN") + (task.agent_name ? " · " + escapeHtml(task.agent_name) : "") +
    '</small></div>'
  ).join("");
}

async function request(path) {
  const initData = window.Telegram?.WebApp?.initData || "";
  if (!initData) throw new Error("Buka melalui tombol Menu bot Telegram agar identitas Owner dapat diverifikasi.");
  const response = await fetch(API_BASE + path, {
    method: "GET",
    cache: "no-store",
    headers: { "X-Telegram-Init-Data": initData }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.reason || data.error || ("HTTP " + response.status));
  return data;
}

function showError(message) {
  const badge = document.getElementById("connectionBadge");
  if (badge) badge.textContent = "● Tidak terhubung";
  const home = sectionBody("Ringkasan");
  if (home) home.innerHTML = '<div class="panel"><b>Data live belum tersedia</b><p class="muted">' +
    escapeHtml(message) + '</p><button class="secondary" data-dashboard-refresh>↻ Coba lagi</button></div>';
  const monitor = sectionBody("Monitoring Agent");
  if (monitor) monitor.innerHTML = '<div class="panel"><b>Monitoring belum terhubung</b><p class="muted">' +
    escapeHtml(message) + '</p><button class="secondary" data-dashboard-refresh>↻ Coba lagi</button></div>';
}

export async function loadDashboardData() {
  const [session, agentsData, tasksData] = await Promise.all([
    request("/api/session"),
    request("/api/agents"),
    request("/api/tasks?limit=30")
  ]);
  return {
    owner: session.owner,
    agents: Array.isArray(agentsData.agents) ? agentsData.agents : [],
    tasks: Array.isArray(tasksData.tasks) ? tasksData.tasks : []
  };
}

export function renderDashboardData(data, page) {
  const summary = summarizeDashboard(data.agents, data.tasks);
  const badge = document.getElementById("connectionBadge");
  if (badge) badge.textContent = "● Owner terverifikasi";

  if (page === "home") {
    const body = sectionBody("Ringkasan");
    if (body) {
      body.innerHTML = '<div class="grid">' +
        metric("Agent terdaftar", summary.agentCount, "Data registry") +
        metric("Agent aktif", summary.activeAgents, "Status registry ACTIVE") +
        metric("Tugas terbaru", summary.taskCount, "Maksimal 30 catatan") +
        metric("Tugas belum selesai", summary.openTasks, "Bukan status COMPLETED") +
        '</div><p class="hint">Angka berasal dari API Worker dan database D1. Status ACTIVE menunjukkan status registry, bukan bukti Agent sedang menjalankan komputasi.</p>';
    }
    const agents = sectionBody("Aktivitas Agent");
    if (agents) {
      agents.innerHTML = '<div class="panel">' + agentRows(data.agents) + '</div>';
      const tag = agents.previousElementSibling?.querySelector(".tag");
      if (tag) tag.textContent = "LIVE REGISTRY";
    }
    const tasks = sectionBody("Aktivitas Tugas");
    if (tasks) tasks.innerHTML = '<div class="panel">' + taskRows(data.tasks) + '</div>';
  }

  if (page === "monitor") {
    const body = sectionBody("Monitoring Agent");
    if (body) {
      body.innerHTML = '<div class="grid">' +
        metric("Agent terdaftar", summary.agentCount, "Registry") +
        metric("Agent aktif", summary.activeAgents, "Status ACTIVE") +
        metric("Tugas terbuka", summary.openTasks, "Dari 30 tugas terbaru") +
        metric("Tugas selesai", summary.completedTasks, "Dari 30 tugas terbaru") +
        '</div><div class="panel">' + agentRows(data.agents) + '</div>' +
        '<div class="panel"><b>Catatan cakupan</b><p class="hint">Ini adalah ringkasan registry dan tugas, bukan pemantauan runtime. Health checks, alert delivery, dan telemetry eksekusi belum disajikan oleh API dashboard.</p><button class="secondary" data-dashboard-refresh>↻ Perbarui data</button></div>';
      const tag = body.previousElementSibling?.querySelector(".tag");
      if (tag) tag.textContent = "LIVE REGISTRY + TASKS";
    }
  }

  if (page === "reports") {
    const body = sectionBody("Laporan & Persetujuan");
    if (body) body.innerHTML = '<div class="panel"><b>Ringkasan data yang tersedia</b><p class="muted">' +
      summary.taskCount + ' tugas terbaru dan ' + summary.agentCount +
      ' Agent registry berhasil dibaca dari Worker.</p><p class="hint">Laporan biaya, riwayat approval, artifact, dan alert belum tersedia melalui endpoint dashboard saat ini. Tidak ada angka yang dibuat sebagai pengganti data tersebut.</p><button class="secondary" data-dashboard-refresh>↻ Perbarui data</button></div>';
  }
}

let lastPage = "";
let loading = false;
async function refreshVisiblePage(force = false) {
  if (loading) return;
  const active = document.querySelector("#nav button.active");
  const page = active?.dataset.page || "home";
  if (!force && page === lastPage) return;
  lastPage = page;
  loading = true;
  try {
    const data = await loadDashboardData();
    renderDashboardData(data, page);
  } catch (error) {
    showError(error?.message || "Permintaan dashboard gagal.");
  } finally {
    loading = false;
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-dashboard-refresh]")) {
      lastPage = "";
      refreshVisiblePage(true);
      return;
    }
    if (event.target.closest("#nav button")) {
      lastPage = "";
      window.setTimeout(() => refreshVisiblePage(true), 0);
    }
  });
  window.addEventListener("pageshow", () => refreshVisiblePage(true));
  window.setTimeout(() => refreshVisiblePage(true), 0);
}
