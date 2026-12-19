ALTER TABLE users
    ADD COLUMN google_sub text UNIQUE,
    ADD COLUMN auth_provider text NOT NULL DEFAULT 'LOCAL';

WITH seeded_staff AS (
    INSERT INTO users (id, email, password_hash, display_name)
    VALUES
        ('b0ea0000-0000-4000-8000-000000000901', 'admin@brewspace.local', '$2a$10$4uNGwWmPH3O9uecn9fmH1umbfFY1Oqj8dc5H/fwee5Gz17Ju5UZLK', 'ผู้ดูแลร้าน BrewSpace'),
        ('b0ea0000-0000-4000-8000-000000000902', 'barista@brewspace.local', '$2a$10$chapNg/RzFUUeHrVWCqth.6UBtkXWxQCQ1UpmsA96kzHrbl2uyFNe', 'บาริสต้าหน้าร้าน'),
        ('b0ea0000-0000-4000-8000-000000000903', 'owner@brewspace.local', '$2a$10$3MAl/ozqaI9jVpZGt3fQBOlHxWghtt89tnLJCcAApnlw678AO4nra', 'เจ้าของร้าน BrewSpace')
    ON CONFLICT (email) DO NOTHING
    RETURNING id, email
)
INSERT INTO user_roles (user_id, role_code)
SELECT s.id,
       CASE s.email
           WHEN 'admin@brewspace.local' THEN 'ADMIN'
           WHEN 'barista@brewspace.local' THEN 'BARISTA'
           WHEN 'owner@brewspace.local' THEN 'OWNER'
       END
FROM seeded_staff s
ON CONFLICT DO NOTHING;
