@echo off
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0scripts\update-faustus.ps1"
if errorlevel 1 (
    pause
    exit /b 1
)
pause
