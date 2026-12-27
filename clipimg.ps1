param([string]$path)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile((Resolve-Path $path))
[System.Windows.Forms.Clipboard]::SetImage($img)
Write-Output "clipboard set: $path"
