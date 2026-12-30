# Gerçek Windows penceresinde: kurulum sihirbazını sayfa sayfa geçer, her sayfanın yazısını ve resmini çıkarır; ya da bütün ekranın resmini alır. test/windows.mjs kullanır
param([string]$Is = 'sihirbaz', [string]$Exe, [string]$Cikti, [string]$Ad = 'kur')
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices;
public class W {
  delegate bool F(IntPtr h, IntPtr l); public struct R { public int L, T, S, A; }
  [DllImport("user32.dll")] static extern bool EnumWindows(F f, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr p, F f, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, StringBuilder l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr h, int id);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  static string Sinif(IntPtr h) { var s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
  static string Metin(IntPtr h) { var s = new StringBuilder(8192); SendMessage(h, 13, (IntPtr)8192, s); return s.ToString(); }
  public static IntPtr Bul(string sinif, string ad) { IntPtr r = IntPtr.Zero; EnumWindows((h, l) => { if (IsWindowVisible(h) && Sinif(h) == sinif && Metin(h).Contains(ad)) { r = h; return false; } return true; }, IntPtr.Zero); return r; }
  public static string Yazi(IntPtr p) { var o = new StringBuilder(Metin(p) + "\n"); EnumChildWindows(p, (h, l) => { if (IsWindowVisible(h)) { var t = Metin(h).Trim(); if (t != "") o.Append("  " + Sinif(h) + (IsWindowEnabled(h) ? "" : " (kapalı)") + ": " + t.Replace("\r\n", " / ") + "\n"); } return true; }, IntPtr.Zero); return o.ToString(); }
}
'@
New-Item -ItemType Directory -Force $Cikti | Out-Null; $Cikti = (Resolve-Path $Cikti).Path
function Resim($ad, $x, $y, $w, $h) { $b = New-Object System.Drawing.Bitmap $w, $h; $g = [System.Drawing.Graphics]::FromImage($b); $g.CopyFromScreen($x, $y, 0, 0, $b.Size); $b.Save((Join-Path $Cikti "$ad.png")); $g.Dispose(); $b.Dispose() }
function Pencere($ad, $h) { $r = New-Object W+R; [void][W]::GetWindowRect($h, [ref]$r); Resim $ad $r.L $r.T ($r.S - $r.L) ($r.A - $r.T) }
if ($Is -eq 'ekran') { $e = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; Resim $Ad 0 0 $e.Width $e.Height; "ekran $($e.Width)x$($e.Height)"; exit 0 }
[void](Start-Process $Exe -PassThru)
$onceki = ''; $n = 0; $var = $false; $bos = 0; $ayni = 0; $surede = $false
for ($i = 0; $i -lt 1200; $i++) {
  Start-Sleep -Milliseconds 200
  $h = [W]::Bul('#32770', 'MarsPDF')
  if ($h -eq [IntPtr]::Zero) { if ($var) { if (++$bos -gt 12) { "bitti: $n sayfa"; exit 0 } } elseif ($i -gt 300) { 'pencere açılmadı'; exit 2 }; continue }
  $var = $true; $bos = 0; $d = [W]::GetDlgItem($h, 1); $t = [W]::Yazi($h)
  if ($d -eq [IntPtr]::Zero) { "--- beklenmeyen pencere`n$t"; Pencere "$Ad-beklenmeyen" $h; exit 3 }
  if (-not ([W]::IsWindowEnabled($d) -and [W]::IsWindowVisible($d))) { if (-not $surede -and $n -gt 0) { $surede = $true; Start-Sleep -Milliseconds 1500; if ([W]::IsWindowVisible($h)) { Pencere "$Ad-sure" $h } }; continue }
  if ($t -eq $onceki) { if (++$ayni -gt 60) { "--- ilerlemiyor`n$t"; exit 4 }; continue }
  $ayni = 0; [void][W]::SetForegroundWindow($h); Start-Sleep -Milliseconds 500; $t = [W]::Yazi($h); $n++; Pencere "$Ad-$n" $h; "--- $Ad-$n`n$t"; $onceki = $t
  [void][W]::PostMessage($d, 0xF5, [IntPtr]::Zero, [IntPtr]::Zero)
}
'süre doldu'; exit 5
