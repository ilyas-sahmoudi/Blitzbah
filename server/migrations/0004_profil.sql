-- Profil du joueur (tout est facultatif)
ALTER TABLE users ADD COLUMN first_name TEXT;
ALTER TABLE users ADD COLUMN gender TEXT;          -- 'f', 'm' ou 'x' (ne pas dire)
ALTER TABLE users ADD COLUMN birthday TEXT;        -- AAAA-MM-JJ
ALTER TABLE users ADD COLUMN country TEXT;
ALTER TABLE users ADD COLUMN city TEXT;
ALTER TABLE users ADD COLUMN phone TEXT;
ALTER TABLE users ADD COLUMN contact_ok INTEGER NOT NULL DEFAULT 0;   -- accepte d'être contacté (nouveautés)
ALTER TABLE users ADD COLUMN bio TEXT;
