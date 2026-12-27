Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$c = [System.Windows.Forms.Clipboard]::GetDataObject()
if ($c -eq $null) { Write-Output "clipboard empty"; exit }
$formats = $c.GetFormats()
Write-Output ("formats: " + ($formats -join ", "))
if ($c.GetDataPresent([System.Windows.Forms.DataFormats]::Bitmap)) {
    $img = $c.GetData([System.Windows.Forms.DataFormats]::Bitmap)
    $img.Save("C:\Work\VoiceSoccer\player_turn_clip.png", [System.Drawing.Imaging.ImageFormat]::Png)
    Write-Output ("saved bitmap " + $img.Width + "x" + $img.Height)
}
