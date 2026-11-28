@echo off
rem Usage : lancer_mongosh.bat script.js  (execute un script mongosh sur la base locale)
title NosCites %~n1
set "PATH=%LOCALAPPDATA%\Programs\mongosh;%PATH%"
cd /d "%~dp0"
prompt NosCites$G
echo on
mongosh "mongodb://localhost:27017" --quiet --file %1
@echo off
echo.
