-- Classement Elo et statistiques
ALTER TABLE users ADD COLUMN elo INTEGER NOT NULL DEFAULT 1200;
ALTER TABLE users ADD COLUMN games INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN wins INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN draws INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN losses INTEGER NOT NULL DEFAULT 0;
CREATE INDEX users_elo ON users(elo DESC);

-- Amis : une ligne par sens ; « pending » = demande envoyée par user_id
CREATE TABLE friends (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  friend_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status      TEXT NOT NULL CHECK (status IN ('pending', 'accepted')),
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, friend_id)
);
CREATE INDEX friends_friend ON friends(friend_id);

-- Parties en ligne terminées
CREATE TABLE games (
  id          TEXT PRIMARY KEY,
  white_id    TEXT NOT NULL,
  black_id    TEXT NOT NULL,
  result      TEXT NOT NULL,          -- '1-0', '0-1', '1/2-1/2'
  reason      TEXT NOT NULL,
  moves       TEXT NOT NULL,
  rated       INTEGER NOT NULL,
  base        INTEGER NOT NULL,
  inc         INTEGER NOT NULL,
  white_delta INTEGER NOT NULL DEFAULT 0,
  black_delta INTEGER NOT NULL DEFAULT 0,
  started_at  INTEGER NOT NULL,
  ended_at    INTEGER NOT NULL
);
CREATE INDEX games_white ON games(white_id, ended_at DESC);
CREATE INDEX games_black ON games(black_id, ended_at DESC);
