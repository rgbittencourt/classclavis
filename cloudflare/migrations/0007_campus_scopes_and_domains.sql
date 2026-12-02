CREATE TABLE institution_domains (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id),
  domain TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);

CREATE INDEX institution_domains_institution_idx ON institution_domains(institution_id,status);

INSERT INTO institution_domains (id,institution_id,domain,status,created_at)
VALUES ('domain_ifsc','inst_ifsc','ifsc.edu.br','active',datetime('now'));
