# Sauvegarde quotidienne des données de l'outil compagnie-gestion.
# Télécharge toutes les données partagées (format « Restaurer » de l'appli).
# Garde les 14 derniers jours, plus la sauvegarde du lundi des 12 dernières semaines.
# Avec -CopieVers (un ou plusieurs dossiers séparés par « ; », par exemple « G:\Mi unidad\Sauvegardes compagnie-gestion;G:\Mi unidad\Mauteurs\7. Sauvegardes de l'outil ») : pour chaque dossier qui existe,
# y copie aussi la sauvegarde du jour, avec la même règle de conservation ; sinon, ne fait rien de plus.
# Lancée chaque soir par la tâche planifiée « Sauvegarde compagnie-gestion » (voir installer-sauvegarde.ps1).
param(
  [string]$Dossier = "$env:USERPROFILE\Documents\Sauvegardes compagnie-gestion",
  [string]$Url = 'https://compagnie-gestion.fly.dev/api/sauvegarde',
  [string]$CopieVers = '',
  [int]$Jours = 14,
  [int]$Semaines = 12
)
$ErrorActionPreference = 'Stop'
$fichierJeton = Join-Path $env:USERPROFILE '.compagnie-gestion\jeton-sauvegarde.txt'
$journal = Join-Path $Dossier 'journal.txt'
New-Item -ItemType Directory -Force -Path $Dossier | Out-Null
function Noter($texte) { Add-Content -Path $journal -Value ("{0:yyyy-MM-dd HH:mm}  {1}" -f (Get-Date), $texte) -Encoding UTF8 }

# Conservation : les $Jours derniers jours, et le fichier du lundi des $Semaines dernières semaines.
function Faire-Rotation([string]$Ou) {
  $aujourdhui = (Get-Date).Date
  foreach ($f in Get-ChildItem -Path $Ou -Filter 'sauvegarde-compagnie-*.json') {
    if ($f.Name -notmatch '^sauvegarde-compagnie-(\d{4}-\d{2}-\d{2})\.json$') { continue }
    $date = [datetime]::ParseExact($Matches[1], 'yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture)
    $age = ($aujourdhui - $date).Days
    $garder = ($age -lt $Jours) -or ($date.DayOfWeek -eq [DayOfWeek]::Monday -and $age -lt 7 * $Semaines)
    if (-not $garder) { Remove-Item -Force $f.FullName }
  }
}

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
  Faire-Rotation $Dossier
} catch {
  Noter "ÉCHEC  $($_.Exception.Message)"
  exit 1
}

# Copie (Google Drive…) : une erreur ici n'annule pas la sauvegarde locale, elle est seulement notée.
foreach ($copie in ($CopieVers -split ';' | ForEach-Object { $_.Trim() } | Where-Object { $_ })) {
  if (Test-Path -LiteralPath $copie -PathType Container) {
    try {
      Copy-Item -Force -LiteralPath $cible -Destination (Join-Path $copie $nom)
      Faire-Rotation $copie
      Noter "Copie OK  $copie"
    } catch { Noter "ÉCHEC de la copie vers $copie : $($_.Exception.Message)" }
  } else { Noter "Copie ignorée : le dossier $copie n'existe pas" }
}
