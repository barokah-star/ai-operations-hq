const WORKFLOWS = {
  PRB: [
    { key: "strategy", agent: "research-analyst", title: "Strategi konten", output: "Tujuan bisnis, audiens, platform, format, sudut konten, dan indikator keberhasilan." },
    { key: "creative", agent: "prb-operations", title: "Konsep kreatif", output: "Konsep, hook, pesan utama, dan arahan visual sesuai identitas PRB." },
    { key: "script", agent: "prb-operations", title: "Naskah dan shot list", output: "Naskah 30-60 detik, teks layar, shot list, dan kebutuhan footage." },
    { key: "edit", agent: "prb-operations", title: "Paket editing", output: "Urutan edit, pacing, subtitle, audio, caption, dan instruksi produksi mobile-first." },
    { key: "qc", agent: "qa-reviewer", title: "Quality control", output: "Pemeriksaan akurasi, brand, keterbacaan, hak cipta, dan kelengkapan paket." },
  ],
  NARA: [
    { key: "story", agent: "research-analyst", title: "Premis dan riset cerita", output: "Premis, tema, audiens, orisinalitas, dan batas canon." },
    { key: "creative", agent: "nara-creative", title: "Story architecture", output: "Story beats, karakter, konflik, atmosfer, dan ending." },
    { key: "script", agent: "nara-creative", title: "Naskah episode", output: "Narasi 45-60 detik, dialog bila perlu, dan cliffhanger." },
    { key: "storyboard", agent: "nara-creative", title: "Storyboard dan visual prompts", output: "Storyboard per scene, prompt visual mandiri, continuity, dan audio plan." },
    { key: "qc", agent: "qa-reviewer", title: "Continuity dan quality control", output: "Pemeriksaan canon, orisinalitas, kontinuitas, pacing, audio, dan kelayakan produksi." },
  ],
};

export function getProductionStages(workspace) {
  const stages = WORKFLOWS[workspace];
  if (!stages) throw new Error("Unsupported production workspace: " + workspace);
  return stages.map((stage, index) => ({ ...stage, order: index + 1 }));
}

export function buildStageInstruction(workspace, brief, stage) {
  return [
    "PRODUCTION WORKFLOW: " + workspace,
    "STAGE " + stage.order + "/" + getProductionStages(workspace).length + ": " + stage.title,
    "SPECIALIST: " + stage.agent,
    "Original brief: " + brief,
    "Deliverable required: " + stage.output,
    "Use the previous stage artifact as context when available. Do not invent completed work or claim media was generated, edited, or published.",
    "Return a self-contained stage deliverable in Indonesian. End with handoff notes for the next stage.",
  ].join("\n");
}

export function formatPreviousStageContext(artifact) {
  if (!artifact || typeof artifact.content !== "string" || !artifact.content.trim()) return "";
  return [
    "PREVIOUS APPROVED STAGE ARTIFACT",
    "Artifact title: " + (artifact.title || "Untitled"),
    "This is the output of the immediately preceding workflow stage, which has passed Owner approval.",
    "Use it as the source of truth. Preserve decisions unless you identify a concrete conflict; flag conflicts instead of silently rewriting them.",
    "----- BEGIN PREVIOUS ARTIFACT -----",
    artifact.content.slice(0, 7000),
    "----- END PREVIOUS ARTIFACT -----",
  ].join("\n");
}

export async function createProductionWorkflow(env, chatId, parentId, brief) {
  const stages = getProductionStages(parentId.workspace);
  const owner = String(chatId);
  let previousId = parentId.id;
  const created = [];
  for (const stage of stages) {
    const agent = await env.DB.prepare(
      "SELECT id FROM agents WHERE id = ? AND status = 'ACTIVE'"
    ).bind(stage.agent).first();
    if (!agent) throw new Error("Required production agent unavailable: " + stage.agent);
    const id = crypto.randomUUID();
    const instruction = buildStageInstruction(parentId.workspace, brief, stage);
    const title = stage.order + ". " + stage.title + " · " + String(brief).replace(/\s+/g, " ").slice(0, 48);
    await env.DB.prepare(
      "INSERT INTO tasks (id, workspace, title, instruction, owner_chat_id, assigned_agent_id, status) VALUES (?, ?, ?, ?, ?, ?, 'READY')"
    ).bind(id, parentId.workspace, title, instruction, owner, agent.id).run();
    await env.DB.prepare(
      "INSERT INTO task_dependencies (id, owner_chat_id, parent_task_id, child_task_id) VALUES (?, ?, ?, ?)"
    ).bind(crypto.randomUUID(), owner, previousId, id).run();
    await env.DB.prepare(
      "INSERT INTO task_events (id, task_id, event_type, actor, details) VALUES (?, ?, 'PRODUCTION_STAGE_CREATED', 'SYSTEM', ?)"
    ).bind(crypto.randomUUID(), id, JSON.stringify({ workflow_parent: parentId.id, stage: stage.key, order: stage.order, agent: agent.id })).run();
    created.push({ id, ...stage });
    previousId = id;
  }
  return created;
}
