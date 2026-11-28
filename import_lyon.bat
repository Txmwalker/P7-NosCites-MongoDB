@echo off
rem Partie 3 - Etape 1 : ajout des annonces de Lyon dans la collection existante noscites.listings_paris
rem Pre-requis : partie3_1_ville_paris.js deja execute (les 95 885 annonces de Paris ont ville = "Paris").
rem ATTENTION : pas d'option --drop ici, sinon mongoimport supprimerait d'abord les donnees de Paris.
title Import Lyon NosCites
set "PATH=C:\Program Files\MongoDB\Tools\100\bin;%LOCALAPPDATA%\Programs\mongosh;%PATH%"
cd /d "%~dp0"
prompt NosCites$G
echo on
mongoimport --uri "mongodb://localhost:27017" --db noscites --collection listings_paris --type csv --headerline --file "listings_Lyon+(1).csv"
mongosh "mongodb://localhost:27017" --quiet --file partie3_2_ville_lyon.js
@echo off
echo.
