# Word, Excel, PowerPoint belgelerini bilgisayarda kurulu Office ile PDF yapar; HEIC gibi resimleri Windows ile PNG'ye cevirir.
# Girdi: JSON dosyasi {jobs:[{in,out,kind,fit,marks,pdfa}]}  Cikti: satir satir JSON
param([string]$f)
$ErrorActionPreference = 'Stop'
try { [Threading.Thread]::CurrentThread.CurrentCulture = New-Object Globalization.CultureInfo -ArgumentList 'en-US' } catch {} # Excel baska bolge ayarinda komutlari reddedebiliyor
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$req = [IO.File]::ReadAllText($f, [Text.Encoding]::UTF8) | ConvertFrom-Json
function Say($o) { [Console]::Out.WriteLine((ConvertTo-Json -InputObject $o -Compress -Depth 6)); [Console]::Out.Flush() }
function Pids($n) { @(Get-Process -Name $n -ErrorAction SilentlyContinue | ForEach-Object { $_.Id }) }
$apps = @{}; $mine = @{}
function App($prog, $proc) {
  if (-not $apps.ContainsKey($prog)) {
    $old = Pids $proc
    $apps[$prog] = New-Object -ComObject $prog
    $new = @(Pids $proc | Where-Object { $old -notcontains $_ })
    $mine[$prog] = ($new.Count -gt 0)
    Say @{ pids = $new }
  }
  return $apps[$prog]
}
function Word($j) {
  $w = App 'Word.Application' 'WINWORD'
  try { $w.Visible = $false } catch {}
  $w.DisplayAlerts = 0
  try { $w.AutomationSecurity = 3 } catch {}
  $doc = $w.Documents.Open($j.in, $false, $true, $false, 'mars-parola-yok')
  try {
    $item = 0; if ($j.comments) { $item = 7 }
    $marks = 1; if ($j.marks -eq $false) { $marks = 0 }
    $doc.ExportAsFixedFormat($j.out, 17, $false, 0, 0, 1, 1, $item, $true, $true, $marks, $true, $true, [bool]$j.pdfa)
  } finally { try { $doc.Close($false) } catch { try { $doc.Close([ref]$false) } catch {} } }
}
function Excel($j) {
  $x = App 'Excel.Application' 'EXCEL'
  $x.Visible = $false; $x.DisplayAlerts = $false
  try { $x.AutomationSecurity = 3 } catch {}
  try { $x.AskToUpdateLinks = $false } catch {}
  $wb = $x.Workbooks.Open($j.in, 0, $true, 5, 'mars-parola-yok', 'mars-parola-yok', $true)
  try {
    if ($j.fit) { foreach ($s in $wb.Worksheets) { try { $p = $s.PageSetup; $p.Zoom = $false; $p.FitToPagesWide = 1; $p.FitToPagesTall = $false } catch {} } }
    $wb.ExportAsFixedFormat(0, $j.out, 0, $true, $false)
  } finally { try { $wb.Close($false) } catch {} }
}
function PowerPoint($j) {
  $p = App 'PowerPoint.Application' 'POWERPNT'
  try { $p.AutomationSecurity = 3 } catch {}
  $pr = $p.Presentations.Open($j.in, -1, 0, 0)
  try { $pr.SaveAs($j.out, 32) } finally { try { $pr.Close() } catch {} }
}
function Resim($j) {
  Add-Type -AssemblyName PresentationCore, WindowsBase
  $s = [IO.File]::OpenRead($j.in)
  try {
    $d = [Windows.Media.Imaging.BitmapDecoder]::Create($s, [Windows.Media.Imaging.BitmapCreateOptions]::None, [Windows.Media.Imaging.BitmapCacheOption]::OnLoad)
    $e = New-Object Windows.Media.Imaging.PngBitmapEncoder
    $e.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($d.Frames[0]))
    $o = [IO.File]::Create($j.out)
    try { $e.Save($o) } finally { $o.Close() }
  } finally { $s.Close() }
}
$i = 0
try {
  foreach ($j in $req.jobs) {
    try {
      if ($j.kind -eq 'word') { Word $j } elseif ($j.kind -eq 'excel') { Excel $j } elseif ($j.kind -eq 'powerpoint') { PowerPoint $j } else { Resim $j }
      Say @{ i = $i; ok = $true }
    } catch {
      $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }
      Say @{ i = $i; ok = $false; err = [string]$e.Message; hr = $e.HResult }
    }
    $i++
  }
} finally {
  foreach ($k in @($apps.Keys)) {
    try {
      if ($k -eq 'PowerPoint.Application') { if ($mine[$k] -and $apps[$k].Presentations.Count -eq 0) { $apps[$k].Quit() } }
      elseif ($mine[$k]) { if ($k -eq 'Word.Application') { try { $apps[$k].Quit($false) } catch { $apps[$k].Quit([ref]$false) } } else { $apps[$k].Quit() } }
    } catch {}
    try { [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($apps[$k]) } catch {}
  }
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
