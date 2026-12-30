-- Un pseudo n'appartient qu'à un seul joueur (sans tenir compte des majuscules) :
-- la base refuse un doublon, même si deux personnes s'inscrivent à la même seconde.
CREATE UNIQUE INDEX users_name_unique ON users(name COLLATE NOCASE);
