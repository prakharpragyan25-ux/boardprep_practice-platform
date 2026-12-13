# Copies the cloud database (public schema + auth users) into local Supabase.
# Needs only Docker (uses the official postgres image for pg_dump/psql). Nothing is installed.
# Usage:  .\1-database.ps1             dump + restore
#         .\1-database.ps1 -DumpOnly   dump only (files go to .\dump)
param([switch]$DumpOnly)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (-not (Test-Path .env)) { throw "Create .env from .env.example first" }
Get-Content .env | Where-Object { $_ -match '^\s*[A-Z_]+=' } | ForEach-Object {
  $k, $v = $_ -split '=', 2
  Set-Item "env:$($k.Trim())" $v.Trim()
}
if ($env:CLOUD_DB_URL -match '@db\.[a-z0-9]+\.supabase\.co') {
  throw "CLOUD_DB_URL uses the direct host (IPv6 only), which Docker on Windows can't reach. In the Supabase dashboard click Connect > Session pooler and paste that URL (host aws-0-REGION.pooler.supabase.com, user postgres.PROJECTREF) into .env"
}
$img = $env:PG_IMAGE
New-Item -ItemType Directory -Force dump | Out-Null
$dump = (Resolve-Path dump).Path

# Seen from inside a container, the host's localhost is host.docker.internal
$localUrl = $env:LOCAL_DB_URL -replace '@(localhost|127\.0\.0\.1)', '@host.docker.internal'

Write-Host "1/4 Dumping schema (public)..."
docker run --rm -v "${dump}:/dump" $img pg_dump $env:CLOUD_DB_URL `
  --schema-only --no-owner --no-privileges -n public -f /dump/schema.sql
if ($LASTEXITCODE) { throw "schema dump failed" }

Write-Host "2/4 Dumping data (public + auth users)..."
# storage.* is NOT dumped: 2-copy-storage.mjs recreates objects through the Storage API.
docker run --rm -v "${dump}:/dump" $img pg_dump $env:CLOUD_DB_URL `
  --data-only --no-owner --no-privileges -n public -n auth `
  --exclude-table=auth.schema_migrations --exclude-table=auth.flow_state `
  -f /dump/data.sql
if ($LASTEXITCODE) { throw "data dump failed" }

if ($DumpOnly) { Write-Host "Done. Files in $dump"; return }

Write-Host "3/4 Restoring schema into local (errors like 'already exists' are OK)..."
docker run --rm -v "${dump}:/dump" $img psql $localUrl -v ON_ERROR_STOP=0 -f /dump/schema.sql

Write-Host "4/4 Restoring data into local (triggers and FK checks off during load)..."
docker run --rm -v "${dump}:/dump" $img psql $localUrl -v ON_ERROR_STOP=0 `
  -c "SET session_replication_role = replica;" -f /dump/data.sql

Write-Host "Database copied. Next: node 2-copy-storage.mjs"
