@echo off
chcp 65001 >nul
cd /d "%~dp0"
powershell -NoProfile -Command "try{(Invoke-WebRequest 'http://127.0.0.1:6530/healthz' -UseBasicParsing -TimeoutSec 2)|Out-Null; exit 0}catch{exit 1}"
if errorlevel 1 (
  echo 正在启动 653 校史页面...
  start "" http://127.0.0.1:6530
  python app.py --host 0.0.0.0 --port 6530
) else (
  echo 服务已经在运行。
  start "" http://127.0.0.1:6530
  timeout /t 2 >nul
)
