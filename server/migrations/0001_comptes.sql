-- Comptes des joueurs
CREATE TABLE users (
  id          TEXT PRIMARY KEY,
  email       TEXT UNIQUE,
  name        TEXT NOT NULL,
  pass_hash   TEXT,                 -- vide pour un compte Google seul
  pass_salt   TEXT,
  google_sub  TEXT UNIQUE,
  created_at  INTEGER NOT NULL
);

-- Sessions : on ne garde que l'empreinte du jeton
CREATE TABLE sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

-- Profil de jeu (jetons, gemmes, XP, boutique…)
CREATE TABLE profiles (
  user_id     TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data        TEXT NOT NULL,
  updated_at  INTEGER NOT NULL
);

-- Tentatives de connexion, pour freiner les essais en série
CREATE TABLE login_attempts (
  email       TEXT NOT NULL,
  at          INTEGER NOT NULL
);
CREATE INDEX attempts_email ON login_attempts(email, at);
