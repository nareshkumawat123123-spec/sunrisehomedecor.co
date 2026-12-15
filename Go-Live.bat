@echo off
title Sun Rise Home Decor Co. - Live Website & Tunnel
echo Starting Sunrise Home Decor server...
start "Sunrise Server" /min cmd /c "node server.js"
timeout /t 2 /nobreak >nul
echo.
echo Starting Free Public Live URL (look for https://....trycloudflare.com below)...
echo Press Ctrl+C anytime to stop.
echo.
if exist "C:\Program Files (x86)\cloudflared\cloudflared.exe" (
  "C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --url http://127.0.0.1:3000 --no-autoupdate
) else if exist "C:\Program Files\cloudflared\cloudflared.exe" (
  "C:\Program Files\cloudflared\cloudflared.exe" tunnel --url http://127.0.0.1:3000 --no-autoupdate
) else (
  cloudflared tunnel --url http://127.0.0.1:3000 --no-autoupdate
)
pause
