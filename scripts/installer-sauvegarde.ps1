# Installe la sauvegarde quotidienne de compagnie-gestion sur ce PC (à lancer dans PowerShell ;
# relancer ce script remplace la tâche existante, le jeton déjà créé est gardé).
# 1. Crée un jeton secret dans le profil de l'utilisateur (lisible par lui seul).
# 2. Enregistre la tâche planifiée « Sauvegarde compagnie-gestion » : chaque soir à 23 h,
#    ou dès que le PC est allumé si l'heure est passée.
# 3. Affiche la commande flyctl à lancer soi-même pour donner ce jeton au serveur.
# Option -CopieVers : un ou plusieurs dossiers (séparés par « ; ») où copier aussi chaque sauvegarde, par exemple
#   .\installer-sauvegarde.ps1 -CopieVers "G:\Mi unidad\Sauvegardes compagnie-gestion;G:\Mi unidad\Mauteurs\7. Sauvegardes de l'outil"
param(
  [string]$Dossier = "$env:USERPROFILE\Documents\Sauvegardes compagnie-gestion",
  [string]$CopieVers = ''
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
$arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`" -Dossier `"$Dossier`""
if ($CopieVers) { $arguments += " -CopieVers `"$CopieVers`"" }
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arguments
$declencheur = New-ScheduledTaskTrigger -Daily -At 11pm
$reglages = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
Register-ScheduledTask -TaskName 'Sauvegarde compagnie-gestion' -Action $action -Trigger $declencheur -Settings $reglages -Description 'Sauvegarde quotidienne des données de l''outil Mauteurs' -Force | Out-Null
Write-Host "Tâche planifiée installée : chaque soir à 23 h, sauvegarde dans $Dossier"
foreach ($copie in ($CopieVers -split ';' | ForEach-Object { $_.Trim() } | Where-Object { $_ })) {
  if (Test-Path -LiteralPath $copie -PathType Container) { Write-Host "Copie de chaque sauvegarde dans $copie" }
  else { Write-Host "Attention : le dossier $copie n'existe pas pour l'instant ; la copie se fera dès qu'il existera." }
}
Write-Host 'On garde les 14 derniers jours et la sauvegarde du lundi des 12 dernières semaines.'
Write-Host ''
Write-Host 'Si le jeton n''est pas encore sur le serveur, à faire vous-même dans ce dossier (le jeton ne s''affiche pas à l''écran) :'
Write-Host '  flyctl secrets set "SAUVEGARDE_JETON=$(Get-Content $env:USERPROFILE\.compagnie-gestion\jeton-sauvegarde.txt)"'
Write-Host 'Puis, pour tester tout de suite :'
Write-Host "  Start-ScheduledTask -TaskName 'Sauvegarde compagnie-gestion'"
