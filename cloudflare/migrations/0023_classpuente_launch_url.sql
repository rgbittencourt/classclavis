UPDATE applications
SET launch_url='https://rgbittencourt.github.io/classpuente/public/',updated_at=datetime('now')
WHERE slug='classpuente';

UPDATE applications SET version='0.27.1',updated_at=datetime('now') WHERE slug='classclavis';
