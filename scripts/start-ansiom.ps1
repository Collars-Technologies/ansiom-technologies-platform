# Starts the whole Ansiom project on this computer: Docker, database, API and the website on port 3010.
# Safe to run again: whatever already runs is left alone. Other projects are never touched.
#   -Restart   also restarts the API and the website
param([switch]$Restart)
$root = Split-Path $PSScriptRoot
$web = Join-Path $root 'frontend'
$port = 3010

function Test-Docker { cmd /c 'docker info >nul 2>&1'; $LASTEXITCODE -eq 0 }
function Get-Listener { Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 }

if (-not (Test-Docker)) {
  Write-Output 'Starting Docker Desktop. This can take a few minutes.'
  Start-Process "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
  $end = (Get-Date).AddMinutes(8)
  while (-not (Test-Docker)) {
    if ((Get-Date) -gt $end) { Write-Output 'Docker did not start.'; exit 1 }
    Start-Sleep 5
  }
}

Set-Location $root
cmd /c 'docker compose up -d --wait 2>&1'
if ($LASTEXITCODE -ne 0) { Write-Output 'The API did not start.'; exit 1 }
if ($Restart) {
  cmd /c 'docker compose restart api 2>&1'
  cmd /c 'docker compose up -d --wait 2>&1'
}

$listener = Get-Listener
if ($listener) {
  $owner = Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)"
  # Only ever stops a Next.js website that was started on this port.
  if ($owner.CommandLine -notmatch "next.*start.*-p $port") {
    Write-Output "Port $port is used by another program (process $($listener.OwningProcess))."
    exit 1
  }
  if ($Restart) {
    Stop-Process -Id $listener.OwningProcess -Force
    while (Get-Listener) { Start-Sleep -Milliseconds 300 }
    $listener = $null
  }
}
if (-not $listener) {
  if (-not (Test-Path "$web\.next\BUILD_ID")) {
    Write-Output 'Building the website first.'
    cmd /c "npm --prefix `"$web`" run build 2>&1"
    if ($LASTEXITCODE -ne 0) { Write-Output 'The website could not be built.'; exit 1 }
  }
  Start-Process node -ArgumentList 'node_modules/next/dist/bin/next', 'start', '-p', $port -WorkingDirectory $web -WindowStyle Hidden
}

for ($i = 0; $i -lt 60; $i++) {
  try {
    $page = Invoke-WebRequest "http://localhost:$port/" -UseBasicParsing -TimeoutSec 10
    if ($page.StatusCode -eq 200) { Write-Output "Ready: http://localhost:$port and http://localhost:$port/admin/login"; exit 0 }
  } catch { Start-Sleep 1 }
}
Write-Output 'The website did not answer.'
exit 1
