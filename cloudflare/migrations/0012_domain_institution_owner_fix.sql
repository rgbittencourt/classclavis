UPDATE users
SET display_name='Prof. Rogério Bittencourt',
    primary_email_normalized='rogerio.bittencourt@ifsc.edu.br',
    status='active',
    is_owner=1,
    updated_at=datetime('now')
WHERE id='user_owner_rogerio';

UPDATE applications SET version='0.20.0', updated_at=datetime('now') WHERE slug='classclavis';
