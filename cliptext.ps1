param([string]$path)
Add-Type -AssemblyName System.Windows.Forms
$txt = [System.IO.File]::ReadAllText((Resolve-Path $path))
[System.Windows.Forms.Clipboard]::SetText($txt)
Write-Output "clipboard text set: $($txt.Length) chars"
