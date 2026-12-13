@echo off
chcp 65001 >nul
cd /d "%~dp0"
python app.py --host 0.0.0.0 --port 6530 >> "server.log" 2>&1
