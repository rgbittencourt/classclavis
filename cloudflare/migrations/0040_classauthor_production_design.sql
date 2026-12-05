UPDATE applications
SET version='1.25.2', updated_at=datetime('now')
WHERE slug='classauthor';

UPDATE applications
SET version='0.18.2', updated_at=datetime('now')
WHERE slug='classatrium';

UPDATE applications
SET version='0.38.4', updated_at=datetime('now')
WHERE slug='classclavis';
