# Maakt de PDF's in documenten/ opnieuw uit de HTML-bronnen in _bron/documenten/.
# Gebruik: rechtsklik > Uitvoeren met PowerShell, of: powershell -File _bron\maak-pdfs.ps1
# Mappen die met _ beginnen zet GitHub Pages niet online; deze bronnen blijven dus intern.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$prof = Join-Path $env:TEMP 'fmz-pdf-profiel'
Get-ChildItem (Join-Path $PSScriptRoot 'documenten') -Filter *.html | ForEach-Object {
  $pdf = Join-Path $root ('documenten\' + $_.BaseName + '.pdf')
  $url = 'file:///' + ($_.FullName -replace '\\','/')
  & $edge --headless=new --disable-gpu "--user-data-dir=$prof" --no-pdf-header-footer --allow-file-access-from-files --virtual-time-budget=5000 "--print-to-pdf=$pdf" $url | Out-Null
  Write-Output "Gemaakt: $pdf"
}
