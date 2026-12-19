@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Please install Node.js 22.12 or newer first. & pause & exit /b 1)
set "PORT=4323"
set "CUTOFF_REHEARSAL=1"
echo MediQueue Walk-in Cutoff Check - local rehearsal. Close this window to end the demo.
node launch.mjs
if errorlevel 1 pause
