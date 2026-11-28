@echo off
rem Restauration de la sauvegarde NosCites (locations Paris, juin 2024) dans MongoDB
rem Base : noscites / Collection : listings_paris
title Import NosCites
set "PATH=C:\Program Files\MongoDB\Tools\100\bin;%PATH%"
cd /d "%~dp0"
prompt NosCites$G
echo on
mongoimport --version
mongoimport --uri "mongodb://localhost:27017" --db noscites --collection listings_paris --type csv --headerline --drop --file "listings_Paris+(1).csv"
@echo off
echo.
