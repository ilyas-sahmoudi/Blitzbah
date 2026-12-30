-- Deux classements séparés : contre l'IA et en ligne. Tout le monde commence à 800 ;
-- la première partie classée place le joueur (voir kFactor dans shared/elo.ts).
-- Les colonnes elo, rated_games, games, wins, draws, losses deviennent celles du classement en ligne.
ALTER TABLE users ADD COLUMN ai_elo INTEGER NOT NULL DEFAULT 800;
ALTER TABLE users ADD COLUMN ai_rated_games INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN ai_games INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN ai_wins INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN ai_draws INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN ai_losses INTEGER NOT NULL DEFAULT 0;

-- 1. Parties contre l'IA déjà jouées (adversaire « ia:N » ou ancien « bot:N »)
UPDATE users SET
  ai_rated_games = (SELECT COUNT(*) FROM games g WHERE g.rated = 1 AND ((g.white_id = users.id AND (g.black_id LIKE 'ia:%' OR g.black_id LIKE 'bot:%')) OR (g.black_id = users.id AND (g.white_id LIKE 'ia:%' OR g.white_id LIKE 'bot:%')))),
  ai_games = (SELECT COUNT(*) FROM games g WHERE (g.white_id = users.id AND (g.black_id LIKE 'ia:%' OR g.black_id LIKE 'bot:%')) OR (g.black_id = users.id AND (g.white_id LIKE 'ia:%' OR g.white_id LIKE 'bot:%'))),
  ai_wins = (SELECT COUNT(*) FROM games g WHERE (g.white_id = users.id AND (g.black_id LIKE 'ia:%' OR g.black_id LIKE 'bot:%') AND g.result = '1-0') OR (g.black_id = users.id AND (g.white_id LIKE 'ia:%' OR g.white_id LIKE 'bot:%') AND g.result = '0-1')),
  ai_draws = (SELECT COUNT(*) FROM games g WHERE g.result = '1/2-1/2' AND ((g.white_id = users.id AND (g.black_id LIKE 'ia:%' OR g.black_id LIKE 'bot:%')) OR (g.black_id = users.id AND (g.white_id LIKE 'ia:%' OR g.white_id LIKE 'bot:%'))));
UPDATE users SET ai_losses = ai_games - ai_wins - ai_draws;

-- 2. Statistiques en ligne : seulement les parties entre deux joueurs
UPDATE users SET
  rated_games = (SELECT COUNT(*) FROM games g WHERE g.rated = 1 AND (g.white_id = users.id OR g.black_id = users.id) AND g.white_id NOT LIKE 'ia:%' AND g.white_id NOT LIKE 'bot:%' AND g.black_id NOT LIKE 'ia:%' AND g.black_id NOT LIKE 'bot:%'),
  games = (SELECT COUNT(*) FROM games g WHERE (g.white_id = users.id OR g.black_id = users.id) AND g.white_id NOT LIKE 'ia:%' AND g.white_id NOT LIKE 'bot:%' AND g.black_id NOT LIKE 'ia:%' AND g.black_id NOT LIKE 'bot:%'),
  wins = (SELECT COUNT(*) FROM games g WHERE g.white_id NOT LIKE 'ia:%' AND g.white_id NOT LIKE 'bot:%' AND g.black_id NOT LIKE 'ia:%' AND g.black_id NOT LIKE 'bot:%' AND ((g.white_id = users.id AND g.result = '1-0') OR (g.black_id = users.id AND g.result = '0-1'))),
  draws = (SELECT COUNT(*) FROM games g WHERE g.result = '1/2-1/2' AND (g.white_id = users.id OR g.black_id = users.id) AND g.white_id NOT LIKE 'ia:%' AND g.white_id NOT LIKE 'bot:%' AND g.black_id NOT LIKE 'ia:%' AND g.black_id NOT LIKE 'bot:%');
UPDATE users SET losses = games - wins - draws;

-- 3. Elo actuel : il reste là où il a été gagné.
--    Seulement des parties classées contre l'IA : il devient l'Elo IA.
UPDATE users SET ai_elo = elo WHERE ai_rated_games > 0 AND rated_games = 0;
--    Des parties des deux sortes : l'Elo reste en ligne, l'IA repart à 800 avec une partie de placement.
UPDATE users SET ai_rated_games = 0 WHERE ai_rated_games > 0 AND rated_games > 0;
--    Aucune partie classée en ligne : le classement en ligne commence à 800.
UPDATE users SET elo = 800 WHERE rated_games = 0;

CREATE INDEX users_ai_elo ON users(ai_elo DESC);
