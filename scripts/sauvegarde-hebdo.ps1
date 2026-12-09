# Sauvegarde hebdomadaire des données de l'outil compagnie-gestion.
# Télécharge toutes les données partagées (format « Restaurer » de l'appli) et garde les 12 dernières.
# Lancée chaque semaine par la tâche planifiée « Sauvegarde compagnie-gestion » (voir installer-sauvegarde.ps1).
param(
  [string]$Dossier = "$env:USERPROFILE\Documents\Sauvegardes compagnie-gestion",
  [string]$Url = 'https://compagnie-gestion.fly.dev/api/sauvegarde',
  [int]$Garder = 12
)
$ErrorActionPreference = 'Stop'
$fichierJeton = Join-Path $env:USERPROFILE '.compagnie-gestion\jeton-sauvegarde.txt'
$journal = Join-Path $Dossier 'journal.txt'
New-Item -ItemType Directory -Force -Path $Dossier | Out-Null
function Noter($texte) { Add-Content -Path $journal -Value ("{0:yyyy-MM-dd HH:mm}  {1}" -f (Get-Date), $texte) -Encoding UTF8 }
try {
  $jeton = (Get-Content -Path $fichierJeton -Raw).Trim()
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $nom = 'sauvegarde-compagnie-{0:yyyy-MM-dd}.json' -f (Get-Date)
  $cible = Join-Path $Dossier $nom
  $provisoire = "$cible.partiel"
  # La machine Fly peut être en veille : on laisse le temps du réveil et on réessaie une fois.
  for ($essai = 1; $essai -le 2; $essai++) {
    try { Invoke-WebRequest -Uri $Url -Headers @{ Authorization = "Bearer $jeton" } -OutFile $provisoire -UseBasicParsing -TimeoutSec 120; break }
    catch { if ($essai -eq 2) { throw }; Start-Sleep -Seconds 20 }
  }
  $contenu = Get-Content -Path $provisoire -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($contenu.application -ne 'compagnie-gestion') { throw 'Le fichier reçu n''est pas une sauvegarde de l''outil.' }
  Move-Item -Force $provisoire $cible
  $n = ($contenu.donnees.institutions | Measure-Object).Count
  Noter "OK  $nom  ($n institutions, $([math]::Round((Get-Item $cible).Length / 1KB)) Ko)"
  Get-ChildItem -Path $Dossier -Filter 'sauvegarde-compagnie-*.json' | Sort-Object Name -Descending | Select-Object -Skip $Garder | Remove-Item
} catch {
  Noter "ÉCHEC  $($_.Exception.Message)"
  exit 1
}
