# Starts Ansiom by itself after you sign in to Windows.
#   autostart.ps1           switches it on
#   autostart.ps1 -Remove   switches it off
param([switch]$Remove)
$name = 'Ansiom website (port 3010)'
if ($Remove) {
  Unregister-ScheduledTask -TaskName $name -Confirm:$false
  Write-Output 'Automatic start is off.'
  exit
}
$script = Join-Path $PSScriptRoot 'start-ansiom.ps1'
$log = Join-Path (Split-Path $PSScriptRoot) 'start.log'
$command = "& '$script' *> '$log'; exit `$LASTEXITCODE"
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -WindowStyle Hidden -Command `"$command`""
$user = "$env:USERDOMAIN\$env:USERNAME"
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
# Priority 4 is normal. The default would slow the website down whenever the computer is busy.
$settings = New-ScheduledTaskSettingsSet -Priority 4 -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Write-Output "Automatic start is on. The last start is described in $log"
