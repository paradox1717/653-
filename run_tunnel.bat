@echo off
cd /d "%~dp0"
:loop
echo [%date% %time%] starting tunnel >> tunnel.log
cloudflared.exe tunnel --url http://127.0.0.1:6530 --no-autoupdate >> tunnel.log 2>&1
timeout /t 5 /nobreak >nul
goto loop
