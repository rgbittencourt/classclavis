UPDATE applications
SET version='2.0.0', updated_at=datetime('now')
WHERE slug='classauthor';

UPDATE applications
SET version='0.18.3', updated_at=datetime('now')
WHERE slug='classatrium';

UPDATE applications
SET version='0.38.5', updated_at=datetime('now')
WHERE slug='classclavis';
