# Bilgisayara bagli tarayici (WIA). Girdi: {op:'list'} | {op:'caps',id} | {op:'scan',id,dir,feeder,duplex,color,dpi,w,h,bright,contrast}
param([string]$f)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$req = [IO.File]::ReadAllText($f, [Text.Encoding]::UTF8) | ConvertFrom-Json
function Say($o) { [Console]::Out.WriteLine((ConvertTo-Json -InputObject $o -Compress -Depth 6)); [Console]::Out.Flush() }
function Get-P($props, $id) { foreach ($p in $props) { if ($p.PropertyID -eq $id) { return $p } }; return $null }
function Get-V($props, $id) { $p = Get-P $props $id; if ($null -eq $p) { return $null }; try { return $p.Value } catch { return $null } }
function Set-P($props, $id, $v) {
  $p = Get-P $props $id
  if ($null -eq $p) { return }
  try { if ($p.IsReadOnly) { return } } catch {}
  try { $p.Value = $v } catch { try { if ($p.SubType -eq 1) { if ($v -gt $p.SubTypeMax) { $p.Value = $p.SubTypeMax } elseif ($v -lt $p.SubTypeMin) { $p.Value = $p.SubTypeMin } } } catch {} }
}
function Hr($e) { $x = $e.Exception; while ($x.InnerException) { $x = $x.InnerException }; return $x.HResult }
try {
  $mgr = New-Object -ComObject WIA.DeviceManager
  if ($req.op -eq 'list') {
    $l = @()
    foreach ($d in $mgr.DeviceInfos) { if ($d.Type -eq 1) { $l += @{ id = [string]$d.DeviceID; name = [string](Get-V $d.Properties 7) } } }
    Say @{ devices = @($l) }
    exit
  }
  $dev = $null
  foreach ($d in $mgr.DeviceInfos) { if ($d.DeviceID -eq $req.id) { $dev = $d.Connect(); break } }
  if ($null -eq $dev) { Say @{ err = 'Tarayici bulunamadi.'; hr = -2145320939 }; exit }
  $cap = [int](Get-V $dev.Properties 3086)
  if ($req.op -eq 'caps') {
    $it = $dev.Items.Item(1); $x = Get-P $it.Properties 6147; $res = @()
    if ($null -ne $x) { try { if ($x.SubType -eq 2 -or $x.SubType -eq 3) { foreach ($v in $x.SubTypeValues) { $res += [int]$v } } elseif ($x.SubType -eq 1) { $res = @([int]$x.SubTypeMin, [int]$x.SubTypeMax) } } catch {} }
    Say @{ feeder = (($cap -band 1) -ne 0); flatbed = (($cap -band 2) -ne 0 -or $cap -eq 0); duplex = (($cap -band 4) -ne 0); res = @($res); bedW = Get-V $dev.Properties 3074; bedH = Get-V $dev.Properties 3075; ready = (([int](Get-V $dev.Properties 3087) -band 1) -ne 0) }
    exit
  }
  $feed = [bool]$req.feeder
  if ($feed) { $sel = 1; if ($req.duplex) { $sel = 5 }; Set-P $dev.Properties 3088 $sel; Set-P $dev.Properties 3096 1 } elseif (($cap -band 2) -ne 0) { Set-P $dev.Properties 3088 2 }
  $item = $dev.Items.Item(1); $q = $item.Properties
  $intent = 1; if ($req.color -eq 'gray') { $intent = 2 } elseif ($req.color -eq 'mono') { $intent = 4 }
  Set-P $q 6146 $intent
  Set-P $q 6147 ([int]$req.dpi); Set-P $q 6148 ([int]$req.dpi)
  Set-P $q 6149 0; Set-P $q 6150 0
  if ($req.w) { Set-P $q 6151 ([int]($req.w * $req.dpi)); Set-P $q 6152 ([int]($req.h * $req.dpi)) }
  if ($req.bright) { Set-P $q 6154 ([int]$req.bright) }
  if ($req.contrast) { Set-P $q 6155 ([int]$req.contrast) }
  $n = 0
  while ($true) {
    try { $img = $item.Transfer('{B96B3CAB-0728-11D3-9D7B-0000F81EF32E}') }
    catch { $h = Hr $_; if (($n -gt 0) -and (($h -eq -2145320957) -or ($feed -and ($h -eq -2147467259)))) { break }; Say @{ err = [string]$_.Exception.Message; hr = $h; n = $n }; exit }
    $o = Join-Path $req.dir ('sayfa-{0:D4}.bmp' -f $n)
    if (Test-Path -LiteralPath $o) { Remove-Item -LiteralPath $o -Force }
    $img.SaveFile($o)
    try { [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($img) } catch {}
    Say @{ page = $n; file = $o; dpi = Get-V $q 6147 }
    $n++
    if (-not $feed) { break }
    if ($req.stopFile -and (Test-Path -LiteralPath $req.stopFile)) { break }
  }
  Say @{ done = $n }
} catch { Say @{ err = [string]$_.Exception.Message; hr = (Hr $_) } }
