@echo off
setlocal
cd /d "%~dp0"
echo Installing project dependencies...
node --version || (echo Please install Node.js 20 or newer first.& pause & exit /b 1)
npm install || (echo npm install failed.& pause & exit /b 1)
echo Installing Playwright Chromium for MP4 export...
npx playwright install chromium
if errorlevel 1 echo Browser install failed. You can still open the studio with start-windows.bat.
echo.
echo Setup finished. Run start-windows.bat to open the studio.
pause
