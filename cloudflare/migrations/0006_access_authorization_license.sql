ALTER TABLE access_authorizations ADD COLUMN license_id TEXT REFERENCES licenses(id);
CREATE INDEX access_authorizations_license_idx ON access_authorizations(license_id);
