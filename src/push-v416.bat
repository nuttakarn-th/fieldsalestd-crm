@echo off
chcp 65001 >nul
cd /d "D:\Cowork_All\CRM Project\fieldsale-crm-main"
if exist ".git\HEAD.lock"  del /f ".git\HEAD.lock"
if exist ".git\index.lock" del /f ".git\index.lock"

REM ── v416: OTA Dashboard แท็บ "เทียบปี" (2026-2030, ทั้งปี / ช่วงเดือน) ──
git add src/pages/ota/OTAYearCompare.tsx
git add src/pages/ota/OTADashboard.tsx

git commit -m "feat: v416 - OTA year comparison v2 (matched-range default, hide misleading %, 3-zone filter layout)"

echo.
echo === Pushing ===
git push --force-with-lease
echo.
git log --oneline -5
echo DONE
pause
