INSERT OR IGNORE INTO applications
  (id,slug,name,launch_url,status,created_at,updated_at,version,description,capabilities_json,icon_url,manual_url)
VALUES
  ('app_classtilpass','classtilpass','ClassTilpass','https://classtilpass-homologacao.onrender.com/','pilot',datetime('now'),datetime('now'),'0.15.0','Adaptação assistida e revisada de materiais pedagógicos.','["Adaptar materiais com revisão docente","Preservar originais no computador do professor","Exportar cópia adaptada e relatório"]','https://rgbittencourt.github.io/classatrium/assets/apps/classtilpass-icone.svg','https://github.com/rgbittencourt/classtilpass/blob/main/docs/APP-LOCAL.md');

UPDATE applications SET version='0.20.0',updated_at=datetime('now') WHERE slug='classatrium';
UPDATE applications SET version='0.40.0',updated_at=datetime('now') WHERE slug='classclavis';
