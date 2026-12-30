-- Tickets WebSocket : quand le site est servi depuis une autre adresse (copie Vercel),
-- le navigateur ne peut pas joindre le cookie à la connexion directe au serveur.
-- Le site demande alors un ticket (valable 60 s, une seule fois) et le met dans l'adresse.
CREATE TABLE ws_tickets (
  token_hash  TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL
);
