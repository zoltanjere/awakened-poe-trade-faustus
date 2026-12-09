@echo off
setlocal
set "GIT_TERMINAL_PROMPT=0"
set "faustus_app_dir=%LOCALAPPDATA%\Faustus\app"
set "faustus_app=%faustus_app_dir%\Awakened PoE Trade Faustus.exe"

powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0scripts\update-faustus.ps1"
if not exist "%faustus_app%" (
    echo Faustus is not installed yet. Fix the update error above and try again.
    pause
    exit /b 1
)

if errorlevel 1 echo Update failed. Starting the installed version.
start "" /D "%faustus_app_dir%" "%faustus_app%"
