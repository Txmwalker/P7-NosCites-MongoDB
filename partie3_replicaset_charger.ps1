# Partie 3 - Étape 2 : chargement de la base noscites (Paris + Lyon) dans le ReplicaSet rs-noscites
# 1. mongodump de la collection depuis le serveur actuel (localhost:27017)
# 2. mongorestore vers le ReplicaSet : on se connecte au SET (pas à un serveur), le pilote trouve le primaire.
#    --writeConcern majority : l'import n'est confirmé que lorsque Paris ET Lyon ont reçu les données.
#    --drop ne vide que la copie dans le ReplicaSet (rechargement relançable sans doublons), jamais le serveur 27017.
# Exécution : powershell -ExecutionPolicy Bypass -File partie3_replicaset_charger.ps1
$tools = "C:\Program Files\MongoDB\Tools\100\bin"
$dump = Join-Path $env:USERPROFILE "mongodb-noscites\dump"
$rs = "mongodb://localhost:27018,localhost:27019/?replicaSet=rs-noscites"

& "$tools\mongodump.exe" --uri "mongodb://localhost:27017" --db noscites --collection listings_paris --out "$dump" --quiet
Write-Output "mongodump : noscites.listings_paris exportée depuis localhost:27017"
& "$tools\mongorestore.exe" --uri $rs --nsInclude "noscites.listings_paris" --drop --writeConcern "{w:'majority'}" "$dump" 2>&1 |
    Select-String "restoring|finished|document\(s\)" | ForEach-Object { $_.Line -replace '^\S+\s+', '' }
