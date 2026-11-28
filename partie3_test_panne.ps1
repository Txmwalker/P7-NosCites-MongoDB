# Partie 3 - Étape 2 : simulation d'un incident matériel sur le serveur de Paris
# Exécution : powershell -ExecutionPolicy Bypass -File partie3_test_panne.ps1
$mongosh = Join-Path $env:LOCALAPPDATA "Programs\mongosh\mongosh.exe"
$mongod = "C:\Program Files\MongoDB\Server\8.0\bin\mongod.exe"
$racine = Join-Path $env:USERPROFILE "mongodb-noscites\rs"
$rs = "mongodb://localhost:27018,localhost:27019/?replicaSet=rs-noscites"

Write-Output "1) Avant la panne :"
& $mongosh $rs --quiet --eval "print('   ' + rs.status().members.map(m => m.name + ' ' + m.stateStr).join(' | '))"

Write-Output "2) Panne : arrêt brutal du serveur de Paris (processus mongod du port 27018)"
Get-CimInstance Win32_Process -Filter "Name='mongod.exe'" |
    Where-Object { $_.CommandLine -match "--port 27018" } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force; Write-Output "   mongod PID $($_.ProcessId) arrêté" }

Write-Output "3) Bascule automatique :"
$env:PHASE = "apres_panne"
& $mongosh "mongodb://localhost:27019/?directConnection=true" --quiet --file partie3_test_panne.js

Write-Output "4) Retour du serveur de Paris"
$dbpath = Join-Path $racine "paris"; $log = Join-Path $racine "paris.log"
Start-Process -FilePath $mongod -WindowStyle Hidden -ArgumentList @("--replSet", "rs-noscites", "--port", "27018",
    "--dbpath", "`"$dbpath`"", "--bind_ip", "localhost", "--oplogSize", "512", "--logpath", "`"$log`"", "--logappend")
$env:PHASE = "apres_retour"
& $mongosh $rs --quiet --file partie3_test_panne.js
