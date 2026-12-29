@echo off
chcp 65001 >nul
title Publier SHMD Chess
cd /d "%~dp0"
echo 1/2 - API (Cloudflare Workers)...
cd server
call npx wrangler deploy || goto erreur
cd ..\web
echo 2/2 - Site (Cloudflare Pages)...
call npm run build || goto erreur
call npx wrangler pages deploy --branch main || goto erreur
echo.
echo C est en ligne : https://shmd-chess.pages.dev
pause
exit /b 0
:erreur
echo.
echo Une etape a echoue. Lis le message au-dessus.
pause
exit /b 1
