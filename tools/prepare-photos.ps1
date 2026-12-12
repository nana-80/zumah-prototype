# ============================================================================
#  Zumah — prepare photography
#  Takes the handful of genuine, watermark-free photographs from the client's
#  own zumah.net uploads, crops them to the ratios the UI uses and re-encodes
#  them small enough to ship. Deterministic: re-running produces byte-similar
#  files and the same manifest.
#
#  Source of truth : reference/zumah-backup/files/wp-content/uploads (git-ignored)
#  Output           : app/assets/images/photos/*.jpg  + docs/assets-photos.json
# ============================================================================

Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$uploads = Join-Path $root 'reference/zumah-backup/files/wp-content/uploads'
$outDir = Join-Path $root 'app/assets/images/photos'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

# source (relative to uploads) -> output name, target box (w x h), crop anchor
$plan = @(
  @{ src = '2026/06/IMG-20260617-WA0004.jpg';      out = 'gardening-service.jpg';  w = 1200; h = 800; anchor = 'center' },
  @{ src = '2025/10/FB_IMG_17600298537945554.jpg'; out = 'welding-service.jpg';    w = 1200; h = 800; anchor = 'center' },
  @{ src = '2026/06/images-23.jpeg';               out = 'ac-repair.jpg';          w = 1200; h = 800; anchor = 'center' },
  @{ src = '2026/06/IMG-20260605-WA7385.jpg';      out = 'seamstress-studio.jpg';  w = 1200; h = 800; anchor = 'top' },
  @{ src = '2025/10/Shirley-Temple-BeMond-2.jpg';  out = 'cocktail-service.jpg';   w = 1200; h = 800; anchor = 'center' },
  @{ src = '2026/04/IMG-20260423-WA0004.jpg';      out = 'agency-team.jpg';        w = 1200; h = 800; anchor = 'center' },
  @{ src = '2026/04/IMG-20260409-WA0000.jpg';      out = 'consultant-portrait.jpg';w = 1200; h = 800; anchor = 'top' },
  @{ src = '2026/05/Screenshot_20260509_134621.jpg'; out = 'chauffeur-car.jpg';    w = 1200; h = 800; anchor = 'center' },
  @{ src = '2026/11/IMG-20261130-WA0022.jpg';      out = 'phone-repairs.jpg';      w = 1200; h = 800; anchor = 'center' },
  @{ src = '2026/11/IMG-20261125-WA0009.jpg';      out = 'school-furniture.jpg';   w = 1200; h = 800; anchor = 'center' },
  @{ src = '2026/04/Screenshot_20260323_193905.jpg'; out = 'event-drinks.jpg';     w = 1200; h = 800; anchor = 'center' },
  # Wide crops for the hero mosaic and the auth aside.
  @{ src = '2026/06/IMG-20260617-WA0004.jpg';      out = 'hero-gardening.jpg';     w = 1400; h = 1750; anchor = 'center' },
  @{ src = '2025/10/FB_IMG_17600298537945554.jpg'; out = 'hero-welding.jpg';       w = 1400; h = 1050; anchor = 'center' },
  @{ src = '2026/06/images-23.jpeg';               out = 'hero-ac-repair.jpg';     w = 1400; h = 1050; anchor = 'center' },
  @{ src = '2026/04/IMG-20260423-WA0004.jpg';      out = 'auth-team.jpg';          w = 1200; h = 1500; anchor = 'center' }
)

$encoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
  Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
  [System.Drawing.Imaging.Encoder]::Quality, [long]82)

$manifest = @()
foreach ($item in $plan) {
  $srcPath = Join-Path $uploads ($item.src -replace '/', '\')
  if (-not (Test-Path $srcPath)) {
    Write-Warning "missing source: $($item.src)"
    continue
  }
  $img = [System.Drawing.Image]::FromFile((Resolve-Path $srcPath))
  $scale = [Math]::Max($item.w / $img.Width, $item.h / $img.Height)
  $drawW = [int][Math]::Ceiling($img.Width * $scale)
  $drawH = [int][Math]::Ceiling($img.Height * $scale)
  $offsetX = [int](($drawW - $item.w) / 2)
  $offsetY = switch ($item.anchor) {
    'top' { 0 }
    'bottom' { $drawH - $item.h }
    default { [int](($drawH - $item.h) / 2) }
  }

  $bmp = New-Object System.Drawing.Bitmap $item.w, $item.h
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.DrawImage($img, (New-Object System.Drawing.Rectangle 0, 0, $item.w, $item.h),
    (New-Object System.Drawing.Rectangle (-$offsetX), (-$offsetY), $drawW, $drawH),
    [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()

  $dest = Join-Path $outDir $item.out
  $bmp.Save($dest, $encoder, $params)
  $bmp.Dispose()
  $img.Dispose()

  $file = Get-Item $dest
  $manifest += [ordered]@{
    file   = "app/assets/images/photos/$($item.out)"
    source = "wp-content/uploads/$($item.src)"
    width  = $item.w
    height = $item.h
    bytes  = $file.Length
  }
  Write-Output ("{0,-24} {1,4}x{2,-4} {3,6} KB" -f $item.out, $item.w, $item.h, [math]::Round($file.Length / 1KB))
}

$manifestPath = Join-Path $root 'docs/assets-photos.json'
$manifest | ConvertTo-Json -Depth 4 | Set-Content -Path $manifestPath -Encoding UTF8
Write-Output "manifest: docs/assets-photos.json ($($manifest.Count) files)"
