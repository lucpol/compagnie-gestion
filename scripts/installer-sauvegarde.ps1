# Installe la sauvegarde hebdomadaire de compagnie-gestion sur ce PC (à lancer une seule fois, dans PowerShell).
# 1. Crée un jeton secret dans le profil de l'utilisateur (lisible par lui seul).
# 2. Enregistre la tâche planifiée « Sauvegarde compagnie-gestion » : chaque lundi à 9 h,
#    ou dès que le PC est allumé si l'heure est passée.
# 3. Affiche la commande flyctl à lancer soi-même pour donner ce jeton au serveur.
param(
  [string]$Dossier = "$env:USERPROFILE\Documents\Sauvegardes compagnie-gestion"
)
$ErrorActionPreference = 'Stop'
$script = Join-Path $PSScriptRoot 'sauvegarde-hebdo.ps1'
$dossierJeton = Join-Path $env:USERPROFILE '.compagnie-gestion'
$fichierJeton = Join-Path $dossierJeton 'jeton-sauvegarde.txt'
New-Item -ItemType Directory -Force -Path $dossierJeton | Out-Null
if (-not (Test-Path $fichierJeton)) {
  $octets = New-Object byte[] 32
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($octets)
  ($octets | ForEach-Object { $_.ToString('x2') }) -join '' | Set-Content -Path $fichierJeton -NoNewline -Encoding ASCII
  icacls $fichierJeton /inheritance:r /grant:r "$($env:USERNAME):(R,W)" | Out-Null
}
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`" -Dossier `"$Dossier`""
$declencheur = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday -At 9am
$reglages = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
Register-ScheduledTask -TaskName 'Sauvegarde compagnie-gestion' -Action $action -Trigger $declencheur -Settings $reglages -Description 'Sauvegarde hebdomadaire des données de l''outil Mauteurs' -Force | Out-Null
Write-Host "Tâche planifiée installée : chaque lundi à 9 h, sauvegarde dans $Dossier"
Write-Host ''
Write-Host 'Dernière étape, à faire vous-même dans ce dossier (le jeton ne s''affiche pas à l''écran) :'
Write-Host '  flyctl secrets set "SAUVEGARDE_JETON=$(Get-Content $env:USERPROFILE\.compagnie-gestion\jeton-sauvegarde.txt)"'
Write-Host 'Puis, pour tester tout de suite :'
Write-Host "  Start-ScheduledTask -TaskName 'Sauvegarde compagnie-gestion'"
