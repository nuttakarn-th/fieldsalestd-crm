@echo off
chcp 65001 >nul
cd /d "D:\Cowork_All\CRM Project\fieldsale-crm-main"
if exist ".git\HEAD.lock"  del /f ".git\HEAD.lock"
if exist ".git\index.lock" del /f ".git\index.lock"

REM ── v412: Flipbook ตัวเลขเพี้ยน — PDF.js 4.x + cMap/standard fonts ──
git add src/lib/pdfjs.ts
git add src/lib/pdfCover.ts
git add src/pages/TourPackagePresentation.tsx

git commit -m "fix: v412 - flipbook garbled digits (pdf.js 4.10 + cMap + standard fonts, v3 fallback)"

echo.
echo === Pushing ===
git push --force-with-lease
echo.
git log --oneline -5
echo DONE
pause
