-- Skills Engine foundation: catalog, immutable version snapshots, assignments, and execution ledger.
-- This migration creates metadata only. It does not execute skills or call any AI provider.

CREATE TABLE IF NOT EXISTS skills (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('DRAFT', 'ACTIVE', 'DEPRECATED', 'ARCHIVED')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS skill_versions (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  version TEXT NOT NULL,
  instructions TEXT NOT NULL,
  input_schema_json TEXT NOT NULL DEFAULT '{}'
    CHECK (json_valid(input_schema_json)),
  output_schema_json TEXT NOT NULL DEFAULT '{}'
    CHECK (json_valid(output_schema_json)),
  changelog TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'ACTIVE', 'RETIRED')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (skill_id, version),
  UNIQUE (skill_id, id)
);

-- Keep version content immutable; only lifecycle status may change.
CREATE TRIGGER IF NOT EXISTS trg_skill_versions_content_immutable
BEFORE UPDATE OF skill_id, version, instructions, input_schema_json, output_schema_json, changelog, created_at
ON skill_versions
BEGIN
  SELECT RAISE(ABORT, 'skill version content is immutable; create a new version');
END;

CREATE TRIGGER IF NOT EXISTS trg_skill_versions_no_delete
BEFORE DELETE ON skill_versions
BEGIN
  SELECT RAISE(ABORT, 'skill versions cannot be deleted');
END;

CREATE TABLE IF NOT EXISTS agent_skill_assignments (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  skill_version_id TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 100 CHECK (priority BETWEEN 1 AND 1000),
  status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'PAUSED', 'REVOKED')),
  assigned_by TEXT NOT NULL DEFAULT 'OWNER',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (agent_id, skill_id),
  FOREIGN KEY (skill_id, skill_version_id)
    REFERENCES skill_versions(skill_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS skill_execution_records (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  skill_version_id TEXT NOT NULL,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'CREATED'
    CHECK (status IN ('CREATED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED')),
  input_summary TEXT NOT NULL DEFAULT '' CHECK (length(input_summary) <= 2000),
  output_summary TEXT NOT NULL DEFAULT '' CHECK (length(output_summary) <= 4000),
  error_message TEXT NOT NULL DEFAULT '' CHECK (length(error_message) <= 2000),
  started_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (skill_id, skill_version_id)
    REFERENCES skill_versions(skill_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_skill_versions_skill_status
  ON skill_versions(skill_id, status);
CREATE INDEX IF NOT EXISTS idx_agent_skill_assignments_agent_status
  ON agent_skill_assignments(agent_id, status, priority);
CREATE INDEX IF NOT EXISTS idx_agent_skill_assignments_skill
  ON agent_skill_assignments(skill_id, status);
CREATE INDEX IF NOT EXISTS idx_skill_execution_agent_created
  ON skill_execution_records(agent_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_skill_execution_task
  ON skill_execution_records(task_id);
CREATE INDEX IF NOT EXISTS idx_skill_execution_status
  ON skill_execution_records(status, created_at DESC);

-- Initial reusable skill catalog. Instructions are versioned snapshots, not live prompts.
INSERT OR IGNORE INTO skills (id, slug, name, description, category) VALUES
  ('skill-research-analysis', 'research-analysis', 'Research & Analysis', 'Riset terstruktur, pengumpulan bukti, dan sintesis temuan.', 'RESEARCH'),
  ('skill-fact-checking', 'fact-checking', 'Fact Checking', 'Memvalidasi klaim, angka, tanggal, dan sumber.', 'QUALITY'),
  ('skill-creative-writing', 'creative-writing', 'Creative Writing', 'Mengembangkan konsep, cerita, naskah, dan copy kreatif.', 'CREATIVE'),
  ('skill-marketing-campaign', 'marketing-campaign', 'Marketing Campaign Planning', 'Merancang kampanye, kalender konten, dan eksperimen pemasaran.', 'MARKETING'),
  ('skill-storyboard-planning', 'storyboard-planning', 'Storyboard & Visual Planning', 'Mengubah naskah menjadi storyboard, shot list, dan arahan visual.', 'PRODUCTION'),
  ('skill-distribution-analytics', 'distribution-analytics', 'Distribution & Analytics', 'Menyiapkan metadata distribusi dan menganalisis performa konten.', 'DISTRIBUTION'),
  ('skill-operations-design', 'operations-design', 'Operations & SOP Design', 'Merancang SOP, alur kerja, dan peningkatan operasional.', 'OPERATIONS'),
  ('skill-financial-analysis', 'financial-analysis', 'Financial Analysis', 'Menganalisis pendapatan, biaya, margin, dan kinerja.', 'FINANCE'),
  ('skill-product-research', 'product-research', 'Product & Affiliate Research', 'Memvalidasi produk, harga, komisi, dan potensi margin.', 'COMMERCE'),
  ('skill-task-planning', 'task-planning-routing', 'Task Planning & Agent Routing', 'Memecah tujuan menjadi tugas dan memilih agen yang sesuai.', 'ORCHESTRATION'),
  ('skill-technical-analysis', 'technical-analysis', 'Technical Analysis', 'Menganalisis kebutuhan teknis, sistem, dan implementasi.', 'ENGINEERING');

INSERT OR IGNORE INTO skill_versions
  (id, skill_id, version, instructions, input_schema_json, output_schema_json, changelog, status)
VALUES
  ('sv-research-analysis-1', 'skill-research-analysis', '1.0.0', 'Riset pertanyaan secara terstruktur. Pisahkan fakta, inferensi, dan rekomendasi. Catat sumber, tanggal, serta ketidakpastian. Jangan mengarang data.', '{"type":"object","required":["question"],"properties":{"question":{"type":"string"},"context":{"type":"string"}}}', '{"type":"object","required":["findings","sources","uncertainties"],"properties":{"findings":{"type":"array"},"sources":{"type":"array"},"uncertainties":{"type":"array"}}}', 'Versi awal katalog Skills Engine.', 'ACTIVE'),
  ('sv-fact-checking-1', 'skill-fact-checking', '1.0.0', 'Uji setiap klaim terhadap bukti yang tersedia. Tandai VERIFIED, UNVERIFIED, atau CONTRADICTED dan jelaskan alasan.', '{"type":"object","required":["claims"],"properties":{"claims":{"type":"array"}}}', '{"type":"object","required":["checks"],"properties":{"checks":{"type":"array"}}}', 'Versi awal katalog Skills Engine.', 'ACTIVE'),
  ('sv-creative-writing-1', 'skill-creative-writing', '1.0.0', 'Kembangkan ide menjadi konsep atau naskah yang jelas. Jaga brief, audiens, format, dan canon proyek. Tandai perubahan canon untuk persetujuan Owner.', '{"type":"object","required":["brief"],"properties":{"brief":{"type":"string"},"format":{"type":"string"},"constraints":{"type":"array"}}}', '{"type":"object","required":["draft","notes"],"properties":{"draft":{"type":"string"},"notes":{"type":"array"}}}', 'Versi awal katalog Skills Engine.', 'ACTIVE'),
  ('sv-marketing-campaign-1', 'skill-marketing-campaign', '1.0.0', 'Rancang kampanye dengan tujuan, audiens, hipotesis, konten, kanal, periode, metrik, dan estimasi biaya. Semua publikasi dan belanja iklan tetap memerlukan persetujuan Owner.', '{"type":"object","required":["objective","workspace"],"properties":{"objective":{"type":"string"},"workspace":{"type":"string"},"budget_limit":{"type":"number"}}}', '{"type":"object","required":["campaign","metrics","approval_required"],"properties":{"campaign":{"type":"object"},"metrics":{"type":"array"},"approval_required":{"type":"boolean"}}}', 'Versi awal katalog Skills Engine.', 'ACTIVE'),
  ('sv-storyboard-planning-1', 'skill-storyboard-planning', '1.0.0', 'Ubah naskah yang disetujui menjadi urutan adegan, framing, aksi, kontinuitas, dan arahan visual. Jangan mengubah cerita tanpa catatan.', '{"type":"object","required":["approved_script"],"properties":{"approved_script":{"type":"string"},"visual_style":{"type":"string"}}}', '{"type":"object","required":["scenes","continuity_notes"],"properties":{"scenes":{"type":"array"},"continuity_notes":{"type":"array"}}}', 'Versi awal katalog Skills Engine.', 'ACTIVE'),
  ('sv-distribution-analytics-1', 'skill-distribution-analytics', '1.0.0', 'Siapkan metadata publikasi dan analisis metrik distribusi. Bedakan data aktual dari estimasi dan jangan menerbitkan tanpa persetujuan Owner.', '{"type":"object","required":["content_context"],"properties":{"content_context":{"type":"string"},"metrics":{"type":"object"}}}', '{"type":"object","required":["publishing_draft","analysis"],"properties":{"publishing_draft":{"type":"object"},"analysis":{"type":"object"}}}', 'Versi awal katalog Skills Engine.', 'ACTIVE'),
  ('sv-operations-design-1', 'skill-operations-design', '1.0.0', 'Petakan proses, pemilik, input, output, risiko, dan indikator. Buat SOP praktis dan usulan perubahan sebagai draft.', '{"type":"object","required":["process"],"properties":{"process":{"type":"string"},"constraints":{"type":"array"}}}', '{"type":"object","required":["workflow","sop","kpis"],"properties":{"workflow":{"type":"array"},"sop":{"type":"array"},"kpis":{"type":"array"}}}', 'Versi awal katalog Skills Engine.', 'ACTIVE'),
  ('sv-financial-analysis-1', 'skill-financial-analysis', '1.0.0', 'Analisis hanya berdasarkan angka yang tersedia. Pisahkan aktual, estimasi, pipeline, biaya, dan kontribusi bersih. Tandai data yang belum direkonsiliasi.', '{"type":"object","required":["financial_data"],"properties":{"financial_data":{"type":"object"},"period":{"type":"string"}}}', '{"type":"object","required":["analysis","data_gaps"],"properties":{"analysis":{"type":"object"},"data_gaps":{"type":"array"}}}', 'Versi awal katalog Skills Engine.', 'ACTIVE'),
  ('sv-product-research-1', 'skill-product-research', '1.0.0', 'Validasi produk, harga, aturan platform, komisi, biaya, dan margin. Bedakan harga teramati dari asumsi. Jangan melakukan pembelian.', '{"type":"object","required":["product_or_category"],"properties":{"product_or_category":{"type":"string"},"platform":{"type":"string"}}}', '{"type":"object","required":["candidates","margin_assumptions","risks"],"properties":{"candidates":{"type":"array"},"margin_assumptions":{"type":"array"},"risks":{"type":"array"}}}', 'Versi awal katalog Skills Engine.', 'ACTIVE'),
  ('sv-task-planning-1', 'skill-task-planning', '1.0.0', 'Pecah tujuan menjadi 2 sampai 5 tugas yang dapat diverifikasi. Pilih agen berdasarkan workspace dan kompetensi. Tetapkan dependensi dan acceptance criteria. Jangan menjalankan tindakan eksternal.', '{"type":"object","required":["goal","workspace"],"properties":{"goal":{"type":"string"},"workspace":{"type":"string"},"constraints":{"type":"array"}}}', '{"type":"object","required":["steps"],"properties":{"steps":{"type":"array"}}}', 'Versi awal katalog Skills Engine.', 'ACTIVE'),
  ('sv-technical-analysis-1', 'skill-technical-analysis', '1.0.0', 'Analisis sistem yang ada sebelum mengusulkan perubahan. Identifikasi dependensi, risiko, opsi minimal, dan tes yang diperlukan. Jangan deploy tanpa persetujuan.', '{"type":"object","required":["technical_question"],"properties":{"technical_question":{"type":"string"},"repository_context":{"type":"string"}}}', '{"type":"object","required":["findings","recommendations","tests"],"properties":{"findings":{"type":"array"},"recommendations":{"type":"array"},"tests":{"type":"array"}}}', 'Versi awal katalog Skills Engine.', 'ACTIVE');

-- Default assignments connect reusable skills to existing specialist agents.
INSERT OR IGNORE INTO agent_skill_assignments (id, agent_id, skill_id, skill_version_id, priority) VALUES
  ('asa-research-analysis', 'research-analyst', 'skill-research-analysis', 'sv-research-analysis-1', 10),
  ('asa-fact-checking', 'research-analyst', 'skill-fact-checking', 'sv-fact-checking-1', 20),
  ('asa-creative-writing', 'nara-script', 'skill-creative-writing', 'sv-creative-writing-1', 10),
  ('asa-marketing-campaign', 'prb-marketing', 'skill-marketing-campaign', 'sv-marketing-campaign-1', 10),
  ('asa-storyboard-planning', 'nara-production', 'skill-storyboard-planning', 'sv-storyboard-planning-1', 10),
  ('asa-distribution-analytics', 'nara-distribution', 'skill-distribution-analytics', 'sv-distribution-analytics-1', 10),
  ('asa-operations-design', 'prb-operations', 'skill-operations-design', 'sv-operations-design-1', 10),
  ('asa-financial-analysis', 'shared-finance', 'skill-financial-analysis', 'sv-financial-analysis-1', 10),
  ('asa-product-research', 'prb-product-growth', 'skill-product-research', 'sv-product-research-1', 10),
  ('asa-task-planning', 'hq-orchestrator', 'skill-task-planning', 'sv-task-planning-1', 10),
  ('asa-technical-analysis', 'platform-engineer', 'skill-technical-analysis', 'sv-technical-analysis-1', 10);
