@echo off
cd /d "%~dp0"
node build.mjs || goto finish
call npx --yes wrangler@4 login || goto finish
call npx --yes wrangler@4 deploy
:finish
pause
