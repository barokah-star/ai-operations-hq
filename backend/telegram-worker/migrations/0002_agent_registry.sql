-- AI Operations HQ: agent registry and task routing
CREATE TABLE IF NOT EXISTS agents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  description TEXT NOT NULL,
  workspaces TEXT NOT NULL DEFAULT '["HQ"]',
  capabilities TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'PAUSED', 'DISABLED')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

ALTER TABLE tasks ADD COLUMN assigned_agent_id TEXT;

CREATE INDEX IF NOT EXISTS idx_tasks_assigned_agent
  ON tasks(assigned_agent_id);

INSERT OR IGNORE INTO agents (id, name, role, description, workspaces, capabilities) VALUES
('hq-orchestrator', 'HQ Orchestrator', 'ORCHESTRATION', 'Menerima dan mengarahkan pekerjaan ke spesialis yang sesuai.', '["HQ","PRB","NARA"]', '["task-routing","coordination","planning"]'),
('platform-engineer', 'Platform Engineer', 'ENGINEERING', 'Menangani arsitektur sistem, backend, database, API, dan infrastruktur.', '["HQ"]', '["backend","database","api","cloudflare","github"]'),
('research-analyst', 'Research Analyst', 'RESEARCH', 'Menangani riset, analisis, validasi informasi, dan rekomendasi.', '["HQ","PRB","NARA"]', '["research","analysis","validation"]'),
('prb-operations', 'PRB Operations', 'BUSINESS_OPERATIONS', 'Menangani sistem operasional, pemasaran, dan pengembangan bisnis PRB.', '["PRB"]', '["barbershop","operations","marketing","pos"]'),
('nara-creative', 'Nara Creative', 'CREATIVE_PRODUCTION', 'Menangani pengembangan ide, naskah, dan produksi kreatif Nara Quiet.', '["NARA"]', '["story","script","horror","creative-production"]'),
('qa-reviewer', 'QA Reviewer', 'QUALITY_ASSURANCE', 'Memeriksa kualitas, konsistensi, dan kelengkapan hasil pekerjaan.', '["HQ","PRB","NARA"]', '["testing","review","quality-control"]');
