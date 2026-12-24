@echo off
chcp 65001 >nul
cd /d "D:\Cowork_All\CRM Project\fieldsale-crm-main"
if exist ".git\HEAD.lock"  del /f ".git\HEAD.lock"
if exist ".git\index.lock" del /f ".git\index.lock"

REM ── v413: JWT auto-refresh (แก้บันทึกไม่ติด) + Banner save retry + ต่างประเทศขึ้นก่อน ──
git add src/store/authStore.ts
git add src/store/siteSettingsStore.ts
git add src/pages/TourPackagePresentation.tsx

REM ── รวม v412 เผื่อยังไม่ได้ push ──
git add src/lib/pdfjs.ts
git add src/lib/pdfCover.ts

git commit -m "fix: v413 - JWT auto-refresh (saves were silently 401), banner save retry/alert, foreign tours first"

echo.
echo === Pushing ===
git push --force-with-lease
echo.
git log --oneline -5
echo DONE
pause
