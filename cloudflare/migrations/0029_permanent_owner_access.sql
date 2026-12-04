-- Somente o proprietário pode manter um código pessoal sem vencimento.
ALTER TABLE access_authorizations ADD COLUMN is_permanent INTEGER NOT NULL DEFAULT 0;

UPDATE access_authorizations
SET is_permanent=1,expires_at='9999-12-31T23:59:59.999Z',updated_at=datetime('now')
WHERE user_id IN (SELECT id FROM users WHERE is_owner=1)
  AND status='active';

UPDATE applications SET version='0.31.1',updated_at=datetime('now') WHERE slug='classclavis';
UPDATE applications SET version='0.16.1',updated_at=datetime('now') WHERE slug='classatrium';
