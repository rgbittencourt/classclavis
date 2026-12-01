INSERT INTO licenses
  (id, public_license_id, subject_type, subject_id, status, not_before, expires_at,
   grace_until, schema_version, license_version, issued_by_user_id, created_at, updated_at)
VALUES
  ('lic_owner_homologation', 'lic_owner_homologation', 'user', 'user_owner_rogerio',
   'active', '2026-12-01T00:00:00.000Z', '2027-12-31T23:59:59.000Z', NULL,
   '1.0', '1.0', 'user_owner_rogerio', datetime('now'), datetime('now'));

INSERT INTO entitlements
  (id, license_id, application_id, scope_type, scope_id, status, created_at, updated_at)
SELECT
  'ent_owner_' || slug, 'lic_owner_homologation', id, 'user', 'user_owner_rogerio',
  'active', datetime('now'), datetime('now')
FROM applications
WHERE status IN ('active', 'pilot');

INSERT INTO audit_events
  (id, occurred_at, actor_user_id, event_type, decision, reason, resource_type,
   resource_id, metadata_json)
VALUES
  ('audit_owner_license_seed', datetime('now'), 'user_owner_rogerio',
   'license_issued', 'allowed', 'homologation_seed', 'license',
   'lic_owner_homologation', '{"environment":"cloudflare-homologation"}');
