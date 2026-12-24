@echo off
setlocal
rem Runs a script with Node. Uses an installed Node if there is one, otherwise the copy inside the ChatGPT app,
rem so nothing extra has to be installed. The app's folder changes with every update, so it is looked up each time.
set "N="
if defined CODEX_MCP_NODE_PATH if exist "%CODEX_MCP_NODE_PATH%" set "N=%CODEX_MCP_NODE_PATH%"
if not defined N if exist "%ProgramFiles%\nodejs\node.exe" set "N=%ProgramFiles%\nodejs\node.exe"
if not defined N if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" set "N=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not defined N for /f "delims=" %%K in ('%SystemRoot%\System32\reg.exe query "HKCU\Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages" 2^>nul ^| %SystemRoot%\System32\findstr.exe /i /c:"\OpenAI.Codex_"') do for /f "tokens=2,*" %%A in ('%SystemRoot%\System32\reg.exe query "%%K" /v PackageRootFolder 2^>nul ^| %SystemRoot%\System32\findstr.exe /i /c:"PackageRootFolder"') do if exist "%%B\app\resources\cua_node\bin\node.exe" set "N=%%B\app\resources\cua_node\bin\node.exe"
if not defined N for /f "delims=" %%P in ('%SystemRoot%\System32\where.exe node 2^>nul') do if not defined N set "N=%%P"
if defined N (
  "%N%" %*
  exit /b
)
echo WisePick could not find Node.js. Open the ChatGPT app once, or install Node from nodejs.org. 1>&2
exit /b 1
