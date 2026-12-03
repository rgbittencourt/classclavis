INSERT OR IGNORE INTO applications (id,slug,name,launch_url,status,created_at,updated_at,version,description,capabilities_json,icon_url,manual_url)
VALUES ('app_classgradus','classgradus','ClassGradus',NULL,'pilot',datetime('now'),datetime('now'),'0.1.0','Execução avaliativa, rubricas, notas e devolutivas.','["Consumir evidências avaliativas explicitamente autorizadas"]',NULL,NULL);

UPDATE applications SET version='0.25.0',updated_at=datetime('now') WHERE slug='classclavis';
