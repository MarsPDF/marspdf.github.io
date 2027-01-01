# Dosyalari panoya koyar: Gezgin, WhatsApp, Outlook ve tarayicilar Ctrl+V ile alir. Girdi: {files:[]}
param([string]$f)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$req = [IO.File]::ReadAllText($f, [Text.Encoding]::UTF8) | ConvertFrom-Json
function Say($o) { [Console]::Out.WriteLine((ConvertTo-Json -InputObject $o -Compress -Depth 6)); [Console]::Out.Flush() }
try {
  Add-Type -AssemblyName System.Windows.Forms
  $l = New-Object System.Collections.Specialized.StringCollection
  foreach ($p in $req.files) { [void]$l.Add([string]$p) }
  $d = New-Object System.Windows.Forms.DataObject
  $d.SetFileDropList($l)
  $k = New-Object System.IO.MemoryStream; $k.Write([byte[]](5, 0, 0, 0), 0, 4); [void]$k.Seek(0, 'Begin')
  $d.SetData('Preferred DropEffect', $k)
  [System.Windows.Forms.Clipboard]::SetDataObject($d, $true, 20, 100)
  Say @{ ok = ([System.Windows.Forms.Clipboard]::GetFileDropList().Count -eq $l.Count) }
} catch { Say @{ ok = $false; err = [string]$_.Exception.Message } }
