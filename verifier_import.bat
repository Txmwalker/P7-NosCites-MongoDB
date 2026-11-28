@echo off
title Verification NosCites
set "PATH=%LOCALAPPDATA%\Programs\mongosh;%PATH%"
cd /d "%~dp0"
prompt NosCites$G
echo on
mongosh "mongodb://localhost:27017" --quiet --file verifier_import.js
@echo off
echo.
