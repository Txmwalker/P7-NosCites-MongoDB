# Depuis l'étape 3 (sharding), ces serveurs font partie du cluster : utiliser partie3_cluster_demarrer.ps1 / partie3_cluster_arreter.ps1
# Partie 3 - Étape 2 : démarrage des 3 serveurs du ReplicaSet rs-noscites (simulés en local sur 3 ports)
#   Paris   : localhost:27018  (serveur de données, primaire souhaité)
#   Lyon    : localhost:27019  (serveur de données, secondaire)
#   Arbitre : localhost:27020  (vote uniquement, aucune donnée ; prévu sur un 3e site)
# Exécution : powershell -ExecutionPolicy Bypass -File partie3_replicaset_demarrer.ps1
# Les données sont stockées hors de OneDrive (%USERPROFILE%\mongodb-noscites) pour éviter la synchronisation des fichiers de base.
$mongod = "C:\Program Files\MongoDB\Server\8.0\bin\mongod.exe"
$racine = Join-Path $env:USERPROFILE "mongodb-noscites\rs"
$serveurs = @(
    @{ nom = "paris";   port = 27018 },
    @{ nom = "lyon";    port = 27019 },
    @{ nom = "arbitre"; port = 27020 }
)
foreach ($s in $serveurs) {
    $dbpath = Join-Path $racine $s.nom
    New-Item -ItemType Directory -Force $dbpath | Out-Null
    $log = Join-Path $racine "$($s.nom).log"
    $arguments = @("--replSet", "rs-noscites", "--port", $s.port, "--dbpath", "`"$dbpath`"",
              "--bind_ip", "localhost", "--oplogSize", "512", "--logpath", "`"$log`"", "--logappend")
    Start-Process -FilePath $mongod -ArgumentList $arguments -WindowStyle Hidden
    Write-Output ("mongod {0,-8} port {1}  dbpath {2}" -f $s.nom, $s.port, $dbpath)
}
# Attente que les 3 ports répondent
foreach ($s in $serveurs) {
    $ok = $false
    for ($i = 0; $i -lt 30 -and -not $ok; $i++) {
        $c = New-Object Net.Sockets.TcpClient
        try { $c.Connect("127.0.0.1", $s.port); $ok = $true } catch { Start-Sleep -Milliseconds 500 } finally { $c.Close() }
    }
    Write-Output ("{0,-8} {1}" -f $s.nom, $(if ($ok) { "à l'écoute" } else { "NE RÉPOND PAS (voir le log)" }))
}
