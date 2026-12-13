@echo off
chcp 65001 >nul
cd /d "%~dp0"
powershell -NoProfile -Command "$m = Select-String -Path 'tunnel.log' -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -Last 1; if ($m) { $u = $m.Matches.Value; Write-Host ''; Write-Host '当前公网地址：' -ForegroundColor Yellow; Write-Host $u -ForegroundColor Cyan; $u | Set-Clipboard; Write-Host ''; Write-Host '已复制到剪贴板，正在打开...'; Start-Process $u } else { Write-Host '还没有生成公网地址，请稍等几秒再运行。' -ForegroundColor Red }"
pause
