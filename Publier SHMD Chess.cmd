@echo off
chcp 65001 >nul
title Publier SHMD Chess
cd /d "%~dp0"
set WRANGLER="%~dp0server\node_modules\.bin\wrangler.cmd"
set LOG="%~dp0_archives\publier.log"
echo Publication du %date% %time% > %LOG%
echo 1/2 - API (Cloudflare Workers)...
cd server
call %WRANGLER% deploy >> %LOG% 2>&1 || goto erreur
cd ..\web
echo 2/2 - Site (Cloudflare Pages)...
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
