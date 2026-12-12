# ============================================================================
#  Zumah — headless screenshot helper
#  usage: powershell -File tools/shot.ps1 -Url 'http://localhost:8000/#/' `
#                      -Width 1440 -Height 1000 -Out "$env:TEMP\home.png"
#
#  Runs Edge headless with reduced motion forced (so entrance animations are
#  already settled in the capture), then downscales the PNG to a readable size.
# ============================================================================

param(
  [string]$Url = 'http://localhost:8000/#/',
  [int]$Width = 1440,
  [int]$Height = 1000,
  [string]$Out = "$env:TEMP\zumah-shot.png",
  [int]$MaxWidth = 1100
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$edgeCandidates = @(
  'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
  'C:\Program Files\Microsoft\Edge\Application\msedge.exe'
)
$edge = $edgeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge not found' }

$raw = [System.IO.Path]::ChangeExtension($Out, '.raw.png')
$previous = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
& $edge --headless=new --disable-gpu --hide-scrollbars --force-prefers-reduced-motion `
  --virtual-time-budget=9000 --window-size="$Width,$Height" --screenshot="$raw" $Url 2>&1 | Out-Null
$ErrorActionPreference = $previous

if (-not (Test-Path $raw)) { throw "screenshot failed for $Url" }

$img = [System.Drawing.Image]::FromFile($raw)
$scale = if ($img.Width -gt $MaxWidth) { $MaxWidth / $img.Width } else { 1 }
$w = [int]($img.Width * $scale)
$h = [int]($img.Height * $scale)
$bmp = New-Object System.Drawing.Bitmap $w, $h
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($img, 0, 0, $w, $h)
$g.Dispose()

if ([System.IO.Path]::GetExtension($Out) -match '^\.jpe?g$') {
  $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
    Where-Object { $_.MimeType -eq 'image/jpeg' }
  $params = New-Object System.Drawing.Imaging.EncoderParameters 1
  $params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
    [System.Drawing.Imaging.Encoder]::Quality, [long]80)
  $bmp.Save($Out, $codec, $params)
} else {
  $bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
}
$bmp.Dispose()
$img.Dispose()
Remove-Item -LiteralPath $raw -Force

Write-Output "$Out ($w x $h)"
