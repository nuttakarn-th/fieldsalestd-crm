@echo off
chcp 65001 >nul
cd /d "D:\Cowork_All\CRM Project\fieldsale-crm-main"
if exist ".git\HEAD.lock"  del /f ".git\HEAD.lock"
if exist ".git\index.lock" del /f ".git\index.lock"

REM ── v414: บังคับล็อกอินใหม่ถ้าไม่มี JWT (แก้ Banner บันทึกไม่ติด) ──
git add src/store/authStore.ts

REM ── รวม v412-v413 เผื่อยังไม่ได้ push ──
git add src/store/siteSettingsStore.ts
git add src/pages/TourPackagePresentation.tsx
git add src/lib/pdfjs.ts
git add src/lib/pdfCover.ts

git commit -m "fix: v414 - force re-login when session has no JWT (site settings/banner saves were anon 401)"

echo.
echo === Pushing ===
git push --force-with-lease
echo.
git log --oneline -5
echo DONE
pause
