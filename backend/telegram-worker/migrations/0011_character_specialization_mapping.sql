-- Bind specialist work profiles to the five approved visual employee characters.
-- Characters are the stable identities; profiles are their work specializations.

ALTER TABLE agents ADD COLUMN character_id TEXT NOT NULL DEFAULT '';
ALTER TABLE agents ADD COLUMN character_name TEXT NOT NULL DEFAULT '';
ALTER TABLE agents ADD COLUMN character_visual_identity TEXT NOT NULL DEFAULT '';

UPDATE agents SET
  character_id = 'reno',
  character_name = 'Reno',
  character_visual_identity = 'Karakter chibi anime dengan kacamata dan aksen biru; identitas riset dan analisis.'
WHERE id IN ('research-analyst', 'prb-customer-insight');

UPDATE agents SET
  character_id = 'luna',
  character_name = 'Luna',
  character_visual_identity = 'Karakter chibi anime dengan aksen pink/ungu; identitas kreatif Nara Quiet, penulisan cerita, dan produksi visual.'
WHERE id IN ('nara-creative', 'nara-script', 'nara-production');

UPDATE agents SET
  character_id = 'kaito',
  character_name = 'Kaito',
  character_visual_identity = 'Karakter chibi anime dengan headset dan aksen biru/teal; identitas teknis dan produksi visual.'
WHERE id = 'platform-engineer';

UPDATE agents SET
  character_id = 'mira',
  character_name = 'Mira',
  character_visual_identity = 'Karakter chibi anime dengan aksen hijau; identitas operasional dan pertumbuhan PRB.'
WHERE id IN ('prb-operations', 'prb-marketing', 'prb-product-growth');

UPDATE agents SET
  character_id = 'raka',
  character_name = 'Raka',
  character_visual_identity = 'Karakter chibi anime dengan aksen ungu; identitas keuangan, performa, dan analisis distribusi.'
WHERE id IN ('shared-finance', 'nara-distribution');

UPDATE agents SET
  character_id = 'ai-manager',
  character_name = 'AI Manager',
  character_visual_identity = 'Karakter chibi anime berambut gelap, headset emerald, seragam forest-green; koordinator pusat.'
WHERE id = 'hq-orchestrator';
