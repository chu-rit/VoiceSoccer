Add-Type -AssemblyName System.Windows.Forms
$c = [System.Windows.Forms.Clipboard]::GetDataObject()
$d = $c.GetData("PNG")
if ($d -ne $null) {
    if ($d -is [System.IO.MemoryStream] -or $d -is [System.IO.Stream]) {
        $ms = New-Object System.IO.MemoryStream
        $d.CopyTo($ms)
        [System.IO.File]::WriteAllBytes("C:\Work\VoiceSoccer\player_turn_raw.png", $ms.ToArray())
        Write-Output ("PNG stream saved: " + $ms.Length + " bytes")
    } elseif ($d -is [byte[]]) {
        [System.IO.File]::WriteAllBytes("C:\Work\VoiceSoccer\player_turn_raw.png", $d)
        Write-Output ("PNG bytes saved: " + $d.Length + " bytes")
    } else {
        Write-Output ("PNG type: " + $d.GetType().FullName)
    }
} else { Write-Output "no PNG format" }
