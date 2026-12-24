@echo off
title WisePick
cd /d "%~dp0"
if not exist "plugins\wisepick\scripts\launch.cmd" (
  echo Please unzip the whole folder first: right-click the zip, choose "Extract All", then run this again.
  echo.
  pause
  exit /b 1
)
call "plugins\wisepick\scripts\launch.cmd" "%~dp0setup.mjs" install --copy %*
set "E=%errorlevel%"
if not "%E%"=="0" echo. & echo It did NOT finish. The line above says why.
echo.
if not defined WISEPICK_NO_PAUSE pause
exit /b %E%
