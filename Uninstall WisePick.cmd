@echo off
title WisePick
cd /d "%~dp0"
call "plugins\wisepick\scripts\launch.cmd" "%~dp0setup.mjs" uninstall
set "E=%errorlevel%"
echo.
if not defined WISEPICK_NO_PAUSE pause
exit /b %E%
