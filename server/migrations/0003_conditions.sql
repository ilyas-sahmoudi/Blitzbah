-- Acceptation des conditions d'utilisation (preuve en cas de litige)
ALTER TABLE users ADD COLUMN terms_version TEXT;
ALTER TABLE users ADD COLUMN terms_at INTEGER;
