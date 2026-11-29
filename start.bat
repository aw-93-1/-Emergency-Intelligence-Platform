@echo off
echo ========================================================
echo   CrisisMap Pakistan - Emergency Intelligence EOC
echo ========================================================
echo Cleaning up previous orphaned instances on ports 3001 and 5173...
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 3001, 5173 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"

where node >nul 2>nul
if %ERRORLEVEL% EQU 0 (
  echo Launching CrisisMap using system Node.js...
  node scripts/dev.js
  goto :eof
)

if exist "%LOCALAPPDATA%\Programs\Microsoft VS Code\Code.exe" (
  echo Launching CrisisMap using embedded Node runtime...
  set ELECTRON_RUN_AS_NODE=1
  "%LOCALAPPDATA%\Programs\Microsoft VS Code\Code.exe" scripts/dev.js
  goto :eof
)

if exist "%LOCALAPPDATA%\Programs\antigravity\Antigravity.exe" (
  echo Launching CrisisMap using Antigravity embedded Node runtime...
  set ELECTRON_RUN_AS_NODE=1
  "%LOCALAPPDATA%\Programs\antigravity\Antigravity.exe" scripts/dev.js
  goto :eof
)

echo [ERROR] Could not locate Node.js runtime. Please install Node.js LTS from https://nodejs.org
pause
