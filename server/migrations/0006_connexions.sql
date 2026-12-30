-- Suivi des connexions, visible seulement par le créateur (page Admin) :
-- dernière activité de chaque compte et historique des connexions (date et méthode, sans adresse IP).
ALTER TABLE users ADD COLUMN last_seen INTEGER;   -- dernière requête du joueur (mise à jour au plus une fois par minute)
CREATE TABLE logins (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at          INTEGER NOT NULL,
  method      TEXT NOT NULL                      -- 'password', 'google' ou 'register'
);
CREATE INDEX logins_at ON logins(at DESC);
