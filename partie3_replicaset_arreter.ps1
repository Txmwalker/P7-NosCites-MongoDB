# Depuis l'étape 3 (sharding), ces serveurs font partie du cluster : utiliser partie3_cluster_demarrer.ps1 / partie3_cluster_arreter.ps1
# Partie 3 - Étape 2 : arrêt propre des 3 serveurs du ReplicaSet rs-noscites (secondaire et arbitre d'abord, primaire en dernier)
# Exécution : powershell -ExecutionPolicy Bypass -File partie3_replicaset_arreter.ps1
# Pour redémarrer : partie3_replicaset_demarrer.ps1 (la configuration du ReplicaSet est conservée dans les dbpath).
$mongosh = Join-Path $env:LOCALAPPDATA "Programs\mongosh\mongosh.exe"
foreach ($port in 27020, 27019, 27018) {
    & $mongosh "mongodb://localhost:$port/?directConnection=true" --quiet --eval "try { db.adminCommand({ shutdown: 1, timeoutSecs: 15 }) } catch (e) {}" 2>$null
    Write-Output "localhost:$port arrêté"
}
