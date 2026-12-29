@echo off
rem Lance le serveur des comptes et le site, chacun dans sa fenetre.
cd /d "%~dp0"
start "SHMD Chess - comptes" cmd /k "cd server && npm run dev"
start "SHMD Chess - site" cmd /k "cd web && npm run dev -- --open"
