# Partie 3 - Étape 3 : arrêt propre du cluster shardé (routeur, puis shards, puis serveur de configuration)
# Exécution : powershell -ExecutionPolicy Bypass -File partie3_cluster_arreter.ps1
# Pour redémarrer : partie3_cluster_demarrer.ps1 (deux fois si mongos n'a pas démarré au premier passage).
$mongosh = Join-Path $env:LOCALAPPDATA "Programs\mongosh\mongosh.exe"
foreach ($port in 27030, 27024, 27023, 27022, 27020, 27019, 27018, 27021) {
    & $mongosh "mongodb://localhost:$port/?directConnection=true" --quiet --eval "try { db.adminCommand({ shutdown: 1, timeoutSecs: 15 }) } catch (e) {}" 2>$null
    Write-Output "localhost:$port arrêté"
}
