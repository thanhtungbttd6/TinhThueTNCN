@echo off
rem Tao bo cai .exe gui khach, ket qua nam trong thu muc dist. Can Node.js 22 tro len.
cd /d "%~dp0"
where node >nul 2>&1 || (
    echo Can cai Node.js: https://nodejs.org/
    pause
    exit /b 1
)
call npm ci || goto loi
call npm run build || goto loi
echo.
echo Xong. Gui khach file trong thu muc dist.
pause
exit /b 0
:loi
echo.
echo Dong goi chua duoc. Xem loi o tren.
pause
exit /b 1
