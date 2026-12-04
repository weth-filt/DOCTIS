param([string]$MongoExecutable = 'C:\Program Files\MongoDB\Server\8.2\bin\mongod.exe')
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$localRoot = [IO.Path]::GetFullPath((Join-Path $projectRoot '.local-doctis-v2'))
$dbPath = [IO.Path]::GetFullPath((Join-Path $localRoot 'mongo'))
if (-not $dbPath.StartsWith($projectRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'V2_PATH_OUTSIDE_WORKSPACE' }
if (-not (Test-Path -LiteralPath $MongoExecutable)) { throw 'MONGOD_NOT_INSTALLED' }
[IO.Directory]::CreateDirectory($dbPath) | Out-Null
$logPath = Join-Path $localRoot 'mongo.log'
# Never touches the existing Mongo service or its files. Bind only to loopback.
$arguments = '--bind_ip 127.0.0.1 --port 27029 --replSet doctis-v2-dev --dbpath "' + $dbPath + '" --logpath "' + $logPath + '" --logappend'
$process = Start-Process -FilePath $MongoExecutable -ArgumentList $arguments -WindowStyle Hidden -PassThru
Write-Output "Requested isolated Mongo process $($process.Id). Verify using node backend/scripts/verify-v2-db.js --bootstrap."
