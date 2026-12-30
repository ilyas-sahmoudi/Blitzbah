-- Nouvel avatar de départ : le logo du jeu, aux couleurs du thème de chacun.
-- Les comptes qui avaient encore l'avatar de départ (le cavalier) passent au logo ; le cavalier reste gratuit dans la boutique.
UPDATE profiles SET data = json_set(data, '$.equipped.avatar', 'avatar-logo')
  WHERE json_extract(data, '$.equipped.avatar') IS NULL OR json_extract(data, '$.equipped.avatar') = 'avatar-cavalier';
