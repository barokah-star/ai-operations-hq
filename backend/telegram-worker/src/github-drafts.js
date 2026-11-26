const OWNER = "barokah-star";
const REPO = "ai-operations-hq";

async function request(env, path, options = {}) {
  if (!env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN belum dikonfigurasi.");
  const response = await fetch("https://api.github.com" + path, {
    ...options,
    headers: {
      "accept": "application/vnd.github+json",
      "authorization": "Bearer " + env.GITHUB_TOKEN,
      "x-github-api-version": "2022-11-28",
      ...(options.headers || {}),
      ...(options.body ? { "content-type": "application/json" } : {})
    }
  });
  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch {}
  if (!response.ok) throw new Error("GitHub API " + response.status + ": " + String(data.message || "request failed").slice(0, 250));
  return data;
}

function allowedPath(workspace, path) {
  const p = String(path || "").replace(/^\/+/, "");
  const root = workspace === "PRB" ? "workspaces/prb/" : workspace === "NARA" ? "workspaces/nara/" : "artifacts/";
  if (!p || p.length > 180 || p.includes(String.fromCharCode(92))) return false;
  if (p.split("/").some(x => !x || x === "." || x === "..")) return false;
  return p.startsWith(root) && [".md", ".txt", ".json", ".csv"].some(ext => p.endsWith(ext));
}

export async function githubDraftStatus(env) {
  return "GITHUB DRAFT WRITER\nRepository: " + OWNER + "/" + REPO + "\nCredential: " + (env.GITHUB_TOKEN ? "TERKONFIGURASI" : "BELUM TERKONFIGURASI") + "\nMode: branch terpisah + draft Pull Request; tidak menulis ke main.";
}

export async function createGithubDraft(env, task, path, title, content) {
  if (!allowedPath(task.workspace, path)) throw new Error("Path ditolak. PRB: workspaces/prb/; NARA: workspaces/nara/; HQ: artifacts/. Ekstensi: md, txt, json, csv.");
  if (!title || title.length > 120 || !content || content.length > 6000) throw new Error("Judul wajib (maks. 120 karakter), isi wajib (maks. 6.000 karakter).");
  const branch = "agent/task-" + task.id.slice(0, 8) + "-" + crypto.randomUUID().slice(0, 8);
  const base = await request(env, "/repos/" + OWNER + "/" + REPO + "/git/ref/heads/main");
  await request(env, "/repos/" + OWNER + "/" + REPO + "/git/refs", { method: "POST", body: JSON.stringify({ ref: "refs/heads/" + branch, sha: base.object.sha }) });
  const filePath = path.split("/").map(encodeURIComponent).join("/");
  const file = await request(env, "/repos/" + OWNER + "/" + REPO + "/contents/" + filePath, {
    method: "PUT",
    body: JSON.stringify({ message: "Draft for task " + task.id.slice(0, 8) + ": " + title, content: btoa(unescape(encodeURIComponent(content))), branch })
  });
  const pr = await request(env, "/repos/" + OWNER + "/" + REPO + "/pulls", {
    method: "POST",
    body: JSON.stringify({ title: "[DRAFT] " + title, head: branch, base: "main", draft: true, body: "AI Operations HQ draft. Task: " + task.id + ". Workspace: " + task.workspace + ". File: " + path + ". Not merged or deployed; Owner review required." })
  });
  return { branch, path, commit: file.commit?.sha, url: pr.html_url, number: pr.number };
}