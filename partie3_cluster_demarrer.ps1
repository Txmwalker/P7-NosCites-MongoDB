# Partie 3 - Étape 3 : démarrage du cluster shardé NosCités (tout est simulé en local, 1 port = 1 serveur)
#
#   Serveur de configuration  cfg-noscites   27021            (carte des chunks et des zones)
#   Shard « paris »           rs-noscites    27018 Paris (primaire) · 27019 copie à Lyon · 27020 arbitre
#   Shard « lyon »            rs-lyon        27022 Lyon (primaire)  · 27023 copie à Paris · 27024 arbitre
#   Routeur                   mongos         27030            (point d'entrée des applications et de Power BI)
#
# Le script ne démarre que ce qui ne tourne pas déjà. mongos n'est lancé qu'une fois le serveur de configuration
# initialisé (partie3_sharding_init.js, phase config) : relancer le script après l'initialisation.
# Exécution : powershell -ExecutionPolicy Bypass -File partie3_cluster_demarrer.ps1
$bin = "C:\Program Files\MongoDB\Server\8.0\bin"
$mongosh = Join-Path $env:LOCALAPPDATA "Programs\mongosh\mongosh.exe"
$racine = Join-Path $env:USERPROFILE "mongodb-noscites"
$shard = @("--shardsvr", "--setParameter", "orphanCleanupDelaySecs=0", "--oplogSize", "512")
$serveurs = @(
    @{ nom = "config";         port = 27021; dir = "config\cfg1";       args = @("--configsvr", "--replSet", "cfg-noscites") },
    @{ nom = "paris (shard paris)";  port = 27018; dir = "rs\paris";    args = @("--replSet", "rs-noscites") + $shard },
    @{ nom = "lyon (copie paris)";   port = 27019; dir = "rs\lyon";     args = @("--replSet", "rs-noscites") + $shard },
    @{ nom = "arbitre paris";        port = 27020; dir = "rs\arbitre";  args = @("--replSet", "rs-noscites") + $shard },
    @{ nom = "lyon (shard lyon)";    port = 27022; dir = "lyon\lyon";   args = @("--replSet", "rs-lyon") + $shard },
    @{ nom = "paris (copie lyon)";   port = 27023; dir = "lyon\paris";  args = @("--replSet", "rs-lyon") + $shard },
    @{ nom = "arbitre lyon";         port = 27024; dir = "lyon\arbitre"; args = @("--replSet", "rs-lyon") + $shard }
)
function Test-Port($port) {
    $c = New-Object Net.Sockets.TcpClient
    try { $c.Connect("127.0.0.1", $port); return $true } catch { return $false } finally { $c.Close() }
}
function Wait-Port($port) { for ($i = 0; $i -lt 40 -and -not (Test-Port $port); $i++) { Start-Sleep -Milliseconds 500 }; Test-Port $port }

foreach ($s in $serveurs) {
    if (Test-Port $s.port) { Write-Output ("{0,-22} {1}  déjà démarré" -f $s.nom, $s.port); continue }
    $dbpath = Join-Path $racine $s.dir
    New-Item -ItemType Directory -Force $dbpath | Out-Null
    $log = "$dbpath.log"
    $arguments = $s.args + @("--port", $s.port, "--dbpath", "`"$dbpath`"", "--bind_ip", "localhost", "--logpath", "`"$log`"", "--logappend")
    Start-Process -FilePath "$bin\mongod.exe" -ArgumentList $arguments -WindowStyle Hidden
    Write-Output ("{0,-22} {1}  {2}" -f $s.nom, $s.port, $(if (Wait-Port $s.port) { "démarré" } else { "NE RÉPOND PAS (voir $log)" }))
}

# Routeur mongos : seulement si le ReplicaSet de configuration est initialisé
if (Test-Port 27030) { Write-Output ("{0,-22} {1}  déjà démarré" -f "mongos", 27030); return }
$cfgOk = & $mongosh "mongodb://localhost:27021/?directConnection=true" --quiet --eval "print(db.hello().setName === 'cfg-noscites')" 2>$null
if ($cfgOk -ne "true") { Write-Output "mongos 27030 : en attente de l'initialisation du serveur de configuration"; return }
$log = Join-Path $racine "mongos.log"
Start-Process -FilePath "$bin\mongos.exe" -WindowStyle Hidden -ArgumentList @("--configdb", "cfg-noscites/localhost:27021",
    "--port", "27030", "--bind_ip", "localhost", "--logpath", "`"$log`"", "--logappend")
Write-Output ("{0,-22} {1}  {2}" -f "mongos (routeur)", 27030, $(if (Wait-Port 27030) { "démarré" } else { "NE RÉPOND PAS (voir $log)" }))
