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
