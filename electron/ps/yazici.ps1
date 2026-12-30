# Kurulu yazicilar: ad, varsayilan mi, iki yuze basar mi, renkli mi. Her yazici ayri satir.
param([string]$f)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
function Say($o) { [Console]::Out.WriteLine((ConvertTo-Json -InputObject $o -Compress -Depth 4)); [Console]::Out.Flush() }
try {
  Add-Type -AssemblyName System.Drawing
  $def = (New-Object System.Drawing.Printing.PrinterSettings).PrinterName
  foreach ($n in [System.Drawing.Printing.PrinterSettings]::InstalledPrinters) {
    $s = New-Object System.Drawing.Printing.PrinterSettings
    $s.PrinterName = $n
    $two = $true; $col = $true
    try { $two = [bool]$s.CanDuplex } catch {}
    try { $col = [bool]$s.SupportsColor } catch {}
    Say @{ name = [string]$n; def = [bool]($n -eq $def); duplex = $two; color = $col }
  }
  Say @{ end = $true }
} catch { Say @{ err = [string]$_.Exception.Message } }
