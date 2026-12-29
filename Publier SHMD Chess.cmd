@echo off
chcp 65001 >nul
title Publier SHMD Chess
cd /d "%~dp0"
set WRANGLER="%~dp0server\node_modules\.bin\wrangler.cmd"
set LOG="%~dp0_archives\publier.log"
echo Publication du %date% %time% > %LOG%
rem CI=1 : wrangler applique les migrations sans attendre de confirmation
set CI=1
cd server
echo 1/3 - Base de donnees : sauvegarde puis mise a jour (migrations)...
rem Une sauvegarde par publication, avec la date : on garde toutes les anciennes
for /f %%d in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HH-mm"') do set STAMP=%%d
if not exist "%~dp0_archives\sauvegardes-base" mkdir "%~dp0_archives\sauvegardes-base"
call %WRANGLER% d1 export shmd-chess --remote --output "%~dp0_archives\sauvegardes-base\base-%STAMP%.sql" >> %LOG% 2>&1 || goto erreur
call %WRANGLER% d1 migrations apply shmd-chess --remote >> %LOG% 2>&1 || goto erreur
echo 2/3 - API (Cloudflare Workers)...
call %WRANGLER% deploy >> %LOG% 2>&1 || goto erreur
cd ..\web
echo 3/3 - Site (Cloudflare Pages)...
call npm run build >> %LOG% 2>&1 || goto erreur
call %WRANGLER% pages deploy dist --project-name shmd-chess --branch main --commit-dirty=true >> %LOG% 2>&1 || goto erreur
type %LOG%
echo.
echo C est en ligne : https://shmd-chess.pages.dev
echo OK >> %LOG%
pause
exit /b 0
:erreur
type %LOG%
echo.
echo Une etape a echoue. Lis le message au-dessus.
echo ERREUR >> %LOG%
pause
exit /b 1
