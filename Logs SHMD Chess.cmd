@echo off
chcp 65001 >nul
title Logs du serveur SHMD Chess
rem Garde en direct les requetes et les erreurs du serveur dans _archives\logs-serveur.txt (ferme la fenetre pour arreter).
set LOG="%~dp0_archives\logs-serveur.txt"
echo Logs du serveur SHMD Chess : ferme cette fenetre pour arreter.
echo Debut %date% %time% > %LOG%
cd /d "%~dp0server"
call "%~dp0server\node_modules\.bin\wrangler.cmd" tail shmd-chess-api --format json >> %LOG% 2>&1
