-- Correct specialist-to-character assignments to match the canonical identity map.
-- Keep 0011 immutable because it has already been applied to the remote D1 database.

UPDATE agents SET
  character_id = 'kaito',
  character_name = 'Kaito',
  character_visual_identity = 'Karakter chibi anime dengan headset dan aksen biru/teal; identitas teknis dan produksi visual.'
WHERE id = 'nara-production';

UPDATE agents SET
  character_id = 'luna',
  character_name = 'Luna',
  character_visual_identity = 'Karakter chibi anime dengan aksen pink/ungu; identitas kreatif Nara Quiet, penulisan cerita, dan produksi visual.'
WHERE id = 'prb-marketing';

UPDATE agents SET
  character_id = 'mira',
  character_name = 'Mira',
  character_visual_identity = 'Karakter chibi anime dengan aksen hijau; identitas operasional dan distribusi PRB/Nara.'
WHERE id = 'nara-distribution';

UPDATE agents SET
  character_id = 'raka',
  character_name = 'Raka',
  character_visual_identity = 'Karakter chibi anime dengan aksen ungu; identitas keuangan, performa, dan pertumbuhan produk/affiliate.'
WHERE id = 'prb-product-growth';
