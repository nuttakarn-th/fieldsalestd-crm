@echo off
chcp 65001 >nul
cd /d "D:\Cowork_All\CRM Project\fieldsale-crm-main"
if exist ".git\HEAD.lock"  del /f ".git\HEAD.lock"
if exist ".git\index.lock" del /f ".git\index.lock"

REM ── v411: Workflow + Org Chart ตามเอกสารงานแยกตำแหน่ง ธ.ค. 2569 ──
git add src/pages/MarketingWorkflow.tsx
git add src/pages/MarketingOrgChart.tsx

REM ── OTA: หน้า SO Tracking ──
git add src/pages/ota/OTASO.tsx
git add src/pages/ota/OTALayout.tsx
git add src/config/roleMenus.ts
git add src/components/RouteGuard.tsx
git add src/pages/ota/OTAPnL.tsx
git add src/pages/Hub.tsx
git add src/pages/ota/OTAContentCalendar.tsx
git add src/pages/ota/OTAPackages.tsx
git add src/pages/ota/OTAPlatforms.tsx
git add src/pages/ota/OTAVehicles.tsx
git add src/App.tsx

REM ── รวม v410 เผื่อยังไม่ได้ push ──
git add src/pages/ota/PickupHotelCombobox.tsx
git add src/pages/ota/OTAOrderEntry.tsx
git add src/pages/ota/OTADashboard.tsx
git add src/components/ActivityFeed.tsx
git add src/components/OTANotificationBell.tsx
git add src/store/serviceStore.ts
git add src/components/PeriodLastChange.tsx
git add src/pages/AllService.tsx

git commit -m "feat: v411 - OTA SO tracking page + marketing workflow/org chart per Dec 2026 role doc"

echo.
echo === Pushing ===
git push --force-with-lease
echo.
git log --oneline -5
echo DONE
pause
