-- Elo selon le niveau du joueur
ALTER TABLE users ADD COLUMN level INTEGER;                              -- Elo de départ choisi (400, 800, 1200, 1600), vide si pas choisi
ALTER TABLE users ADD COLUMN rated_games INTEGER NOT NULL DEFAULT 0;     -- parties classées (en ligne ou contre l'IA)
UPDATE users SET rated_games = (SELECT COUNT(*) FROM games g WHERE g.rated = 1 AND (g.white_id = users.id OR g.black_id = users.id));
-- Une partie contre l'IA est rangée dans games avec « bot:0 » à « bot:3 » comme adversaire.
