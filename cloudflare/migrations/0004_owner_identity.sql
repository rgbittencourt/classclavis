UPDATE users
SET primary_email_normalized = 'rogerio.bittencourt@ifsc.edu.br',
    display_name = 'Prof. Rogério Bittencourt',
    is_owner = 1,
    status = 'active',
    updated_at = datetime('now')
WHERE id = 'user_owner_rogerio';
