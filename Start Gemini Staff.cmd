@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Please install Node.js 22.12 or newer first. & pause & exit /b 1)
set "PORT=4322"
set "STAFF_LAUNCH=1"
node -e "fetch('http://127.0.0.1:4322/api/status',{signal:AbortSignal.timeout(1500)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
  echo Close the existing MediQueue server window, then run this launcher again.
  pause
  exit /b 1
)
echo MediQueue - Staff shift handoff
echo Use a key from a free-tier project without billing at https://aistudio.google.com/api-keys
echo A paid project can incur charges. This demo uses sample desk activity only.
echo Your key is hidden and lasts for this session. Keep this window open.
powershell.exe -NoProfile -Command "$key = Read-Host 'Gemini API key' -AsSecureString; if ($key.Length -eq 0) { exit 1 }; $env:GEMINI_API_KEY = [Net.NetworkCredential]::new('', $key).Password; node.exe launch.mjs; exit $LASTEXITCODE"
if errorlevel 1 pause
