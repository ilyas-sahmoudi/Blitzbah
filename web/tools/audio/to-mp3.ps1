# Convertit un WAV en MP3 avec l'encodeur de Windows (rien a installer).
# Usage : powershell -File to-mp3.ps1 -In fichier.wav -Out fichier.mp3 [-Kbps 96]
param([Parameter(Mandatory)][string]$In, [Parameter(Mandatory)][string]$Out, [int]$Kbps = 96)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
[void][Windows.Media.Transcoding.MediaTranscoder, Windows.Media.Transcoding, ContentType = WindowsRuntime]
[void][Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media.MediaProperties, ContentType = WindowsRuntime]
$methods = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$op = ($methods | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
$prog = ($methods | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' })[0]
function Wait-Op($o, $type) { $t = $op.MakeGenericMethod($type).Invoke($null, @($o)); $t.Wait(); $t.Result }

$inPath = (Resolve-Path $In).Path
$outPath = [IO.Path]::GetFullPath($Out)
$src = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($inPath)) ([Windows.Storage.StorageFile])
$dir = Wait-Op ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync((Split-Path $outPath))) ([Windows.Storage.StorageFolder])
$dst = Wait-Op ($dir.CreateFileAsync((Split-Path $outPath -Leaf), [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
$p = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp3([Windows.Media.MediaProperties.AudioEncodingQuality]::Medium)
$p.Audio.Bitrate = $Kbps * 1000
$t = [Windows.Media.Transcoding.MediaTranscoder]::new()
$ready = Wait-Op ($t.PrepareFileTranscodeAsync($src, $dst, $p)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
if (-not $ready.CanTranscode) { throw "Conversion impossible : $($ready.FailureReason)" }
$prog.MakeGenericMethod([double]).Invoke($null, @($ready.TranscodeAsync())).Wait()
"{0} : {1:N0} Ko" -f (Split-Path $outPath -Leaf), ((Get-Item $outPath).Length / 1KB)
