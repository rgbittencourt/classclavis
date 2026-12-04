-- O gateway sempre devolve enderecos oficiais mantidos pelo ClassClavis.
UPDATE applications SET launch_url='https://classauthor.vercel.app/',updated_at=datetime('now') WHERE slug='classauthor';
UPDATE applications SET launch_url='https://rgbittencourt.github.io/classpuente/public/',updated_at=datetime('now') WHERE slug='classpuente';
UPDATE applications SET launch_url='https://classclavis-homologacao.rogerio-bittencourt-1a9.workers.dev/',updated_at=datetime('now') WHERE slug='classclavis';

UPDATE applications SET version='0.16.0',updated_at=datetime('now') WHERE slug='classatrium';
UPDATE applications SET version='0.31.0',updated_at=datetime('now') WHERE slug='classclavis';
UPDATE applications SET version='0.12.2',updated_at=datetime('now') WHERE slug='classnotlibro';
UPDATE applications SET version='0.11.2',updated_at=datetime('now') WHERE slug='classpuente';
