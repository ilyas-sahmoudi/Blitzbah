-- Test de niveau : l'Elo trouvé par le test (NULL = test pas encore fait). Il devient l'Elo de départ
-- des classements où le joueur n'a encore aucune partie classée. Une seule fois par compte.
ALTER TABLE users ADD COLUMN placement_elo INTEGER;
