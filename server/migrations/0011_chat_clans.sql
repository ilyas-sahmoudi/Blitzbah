-- Chat entre amis et chat de clan.
-- channel : 'dm:<id1>:<id2>' (les deux id dans l'ordre) ou 'clan:<id du clan>'.
-- Les messages sont gardés 90 jours ; hidden = masqué par l'admin après un signalement.
CREATE TABLE messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  channel     TEXT NOT NULL,
  sender_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body        TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  hidden      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX messages_channel ON messages(channel, id DESC);
CREATE INDEX messages_sender ON messages(sender_id, created_at DESC);

-- Dernier message lu par chaque joueur dans chaque conversation (pour les pastilles « non lu »)
CREATE TABLE chat_reads (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel     TEXT NOT NULL,
  last_id     INTEGER NOT NULL,
  PRIMARY KEY (user_id, channel)
);

-- Joueurs bloqués : plus de messages privés ni de demandes d'ami, ses messages de clan sont cachés
CREATE TABLE blocks (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, blocked_id)
);

-- Signalements, lus par l'admin
CREATE TABLE reports (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message_id  INTEGER,
  excerpt     TEXT,
  reason      TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'hidden', 'dismissed'))
);
CREATE INDEX reports_status ON reports(status, created_at DESC);

-- Clans : un joueur est dans un seul clan ; le chef est le membre avec role = 'chef'.
-- open = 1 : tout le monde peut entrer ; open = 0 : il faut le code d'invitation.
CREATE TABLE clans (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  tag         TEXT NOT NULL,
  emblem      TEXT NOT NULL,
  color       TEXT NOT NULL,
  description TEXT,
  open        INTEGER NOT NULL DEFAULT 1,
  code        TEXT NOT NULL,
  points      INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
);
CREATE UNIQUE INDEX clans_name ON clans(name COLLATE NOCASE);
CREATE UNIQUE INDEX clans_tag ON clans(tag COLLATE NOCASE);
CREATE INDEX clans_points ON clans(points DESC);

CREATE TABLE clan_members (
  clan_id     TEXT NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('chef', 'membre')),
  points      INTEGER NOT NULL DEFAULT 0,
  joined_at   INTEGER NOT NULL,
  PRIMARY KEY (clan_id, user_id)
);

-- Points de clan gagnés contre l'IA, limités par jour
CREATE TABLE clan_ai_points (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day         TEXT NOT NULL,
  n           INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);

-- L'admin peut couper le chat d'un joueur pendant quelques jours
ALTER TABLE users ADD COLUMN chat_muted_until INTEGER;
