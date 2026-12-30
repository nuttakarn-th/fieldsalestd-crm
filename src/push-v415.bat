@echo off
chcp 65001 >nul
cd /d "D:\Cowork_All\CRM Project\fieldsale-crm-main"
if exist ".git\HEAD.lock"  del /f ".git\HEAD.lock"
if exist ".git\index.lock" del /f ".git\index.lock"

REM ── v415: ดึงข้อมูลครบทุกแถว (เกิน 1,000) — แก้ OTA orders เก่าหายจากหน้าเว็บ ──
git add src/lib/fetchAll.ts
git add src/store/otaStore.ts
git add src/store/crmStore.ts
git add src/store/serviceStore.ts

REM ── รวม v412-v414 เผื่อยังไม่ได้ push ──
git add src/store/authStore.ts
git add src/store/siteSettingsStore.ts
git add src/pages/TourPackagePresentation.tsx
git add src/lib/pdfjs.ts
git add src/lib/pdfCover.ts

git commit -m "fix: v415 - paginate Supabase loads past 1000-row cap (OTA orders before Jul 19 were hidden)"

echo.
echo === Pushing ===
git push --force-with-lease
echo.
git log --oneline -5
echo DONE
pause
