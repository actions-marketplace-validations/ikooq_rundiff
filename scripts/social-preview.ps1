# Recreate the repository card from the checked-in five-run history screenshot.
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$source = Join-Path $root 'docs/images/history.png'
$destination = Join-Path $root 'docs/images/social-preview.png'
$canvas = New-Object System.Drawing.Bitmap(1280, 640)
$graphics = [System.Drawing.Graphics]::FromImage($canvas)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$dark = [System.Drawing.ColorTranslator]::FromHtml('#0b111c')
$panel = [System.Drawing.ColorTranslator]::FromHtml('#121a28')
$white = [System.Drawing.ColorTranslator]::FromHtml('#f6f8fc')
$muted = [System.Drawing.ColorTranslator]::FromHtml('#c2cee0')
$mint = [System.Drawing.ColorTranslator]::FromHtml('#55e5c0')
$violet = [System.Drawing.ColorTranslator]::FromHtml('#c4b5fd')
$graphics.Clear($dark)
$graphics.FillRectangle((New-Object System.Drawing.SolidBrush($panel)), 670, 73, 555, 474)
$graphics.FillRectangle((New-Object System.Drawing.SolidBrush($violet)), 70, 76, 28, 8)
$graphics.FillRectangle((New-Object System.Drawing.SolidBrush($mint)), 104, 76, 28, 8)
$brand = New-Object System.Drawing.Font('Segoe UI', 28, [System.Drawing.FontStyle]::Bold)
$headline = New-Object System.Drawing.Font('Segoe UI', 42, [System.Drawing.FontStyle]::Bold)
$body = New-Object System.Drawing.Font('Segoe UI', 21, [System.Drawing.FontStyle]::Regular)
$small = New-Object System.Drawing.Font('Segoe UI', 16, [System.Drawing.FontStyle]::Regular)
$graphics.DrawString('RunDiff', $brand, (New-Object System.Drawing.SolidBrush($white)), 68, 98)
$graphics.DrawString('Why did your', $headline, (New-Object System.Drawing.SolidBrush($white)), 68, 168)
$graphics.DrawString('GitHub Actions run', $headline, (New-Object System.Drawing.SolidBrush($white)), 68, 224)
$graphics.DrawString('change?', $headline, (New-Object System.Drawing.SolidBrush($white)), 68, 280)
$graphics.DrawString('Compare a run with up to five', $body, (New-Object System.Drawing.SolidBrush($muted)), 72, 372)
$graphics.DrawString('earlier successes.', $body, (New-Object System.Drawing.SolidBrush($muted)), 72, 407)
$graphics.FillRectangle((New-Object System.Drawing.SolidBrush($mint)), 72, 486, 400, 6)
$graphics.DrawString('What stands out  |  median  |  replay', $small, (New-Object System.Drawing.SolidBrush($white)), 72, 510)
$graphics.DrawString('No backend. No tokens.', $small, (New-Object System.Drawing.SolidBrush($muted)), 72, 563)
$image = [System.Drawing.Image]::FromFile($source)
$graphics.DrawImage($image, (New-Object System.Drawing.Rectangle(690, 94, 515, 368)), (New-Object System.Drawing.Rectangle(0, 0, $image.Width, [int]($image.Width * 368 / 515))), [System.Drawing.GraphicsUnit]::Pixel)
$graphics.FillRectangle((New-Object System.Drawing.SolidBrush($panel)), 690, 462, 515, 64)
$graphics.DrawString('See each earlier run', $body, (New-Object System.Drawing.SolidBrush($white)), 704, 472)
$canvas.Save($destination, [System.Drawing.Imaging.ImageFormat]::Png)
$image.Dispose()
$graphics.Dispose()
$canvas.Dispose()
Write-Output $destination
