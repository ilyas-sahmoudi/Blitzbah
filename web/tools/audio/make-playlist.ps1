# Fabrique la playlist classique a partir des partitions MIDI de mutopiaproject.org.
# Usage : powershell -File make-playlist.ps1 -Midi dossier_midi -Tmp dossier_temporaire
param([Parameter(Mandatory)][string]$Midi, [Parameter(Mandatory)][string]$Tmp)
$ErrorActionPreference = 'Stop'
$dest = Join-Path $PSScriptRoot '..\..\public\music'
$list = @(
  @('moonlight1', 'clair-de-lune-beethoven', '0.7', '1'), @('fur_Elise_WoO59', 'fur-elise', '0.35', '0.88'),
  @('pathetique-2', 'pathetique-2', '0.35', '0.9'), @('wtk1-prelude1', 'prelude-bach', '0.6', '1'),
  @('LVB_Sonate_49no2_2', 'sonate-20', '0.2', '0.9'), @('gymnopedie_1', 'gymnopedie-1', '0.8', '0.85'),
  @('LVB_Sonate_31no2_2', 'sonate-17', '0.35', '1'), @('Chop-28-15', 'prelude-goutte', '0.4', '1'),
  @('pathetique-3', 'pathetique-3', '0.15', '0.92'), @('KV331_1_1_tema', 'sonate-11', '0.25', '1'),
  @('debussy_Ste_Bergamesq_Clair', 'clair-de-lune-debussy', '0.6', '1'), @('Chop-28-4', 'prelude-4', '0.3', '0.9'),
  @('debussy_Arabesque_1', 'arabesque-1', '0.5', '0.8')
)
foreach ($p in $list) {
  $file = (Get-ChildItem $Midi -Recurse -Filter "$($p[0]).mid")[0].FullName
  $wav = Join-Path $Tmp "$($p[1]).wav"
  node (Join-Path $PSScriptRoot 'play-midi.mjs') $file $wav --pedal $p[2] --speed $p[3] --max 300
  if ($LASTEXITCODE) { throw "Echec : $($p[1])" }
  & (Join-Path $PSScriptRoot 'to-mp3.ps1') -In $wav -Out (Join-Path $dest "$($p[1]).mp3") -Kbps 96
}
