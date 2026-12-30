-- Coach IA : nombre de questions posées par jour et par joueur (limite gratuite)
CREATE TABLE coach_usage (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day         TEXT NOT NULL,
  n           INTEGER NOT NULL,
  PRIMARY KEY (user_id, day)
);
