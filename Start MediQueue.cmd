@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Please install Node.js 22.12 or newer first. & pause & exit /b 1)
if not exist dist\index.html (
  call npm.cmd ci || exit /b 1
  call npm.cmd run build || exit /b 1
)
set "PORT=4322"
node -e "fetch('http://127.0.0.1:4322/api/status',{signal:AbortSignal.timeout(1500)}).then(r=>r.json()).then(b=>process.exit(b.data.carmen?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
  start "" "http://127.0.0.1:4322"
  exit /b 0
)
echo Keep this window open while using MediQueue.
node launch.mjs
if errorlevel 1 pause
