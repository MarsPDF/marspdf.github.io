# Belgeyi yeni bir e-postaya ekler ve pencereyi acar; gondermez. Girdi: {files:[],subject,body,to}
param([string]$f)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$req = [IO.File]::ReadAllText($f, [Text.Encoding]::UTF8) | ConvertFrom-Json
function Say($o) { [Console]::Out.WriteLine((ConvertTo-Json -InputObject $o -Compress -Depth 6)); [Console]::Out.Flush() }
try {
  $o = New-Object -ComObject Outlook.Application
  $m = $o.CreateItem(0); $m.Subject = [string]$req.subject; if ($req.to) { $m.To = [string]$req.to }
  if ($req.body) { $m.Body = [string]$req.body }
  foreach ($p in $req.files) { [void]$m.Attachments.Add([string]$p) }
  $m.Display($false); Say @{ ok = $true; via = 'outlook' }; exit
} catch {}
try {
  Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class MarsPosta {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] class Msg { public int reserved; public string subject; public string body; public string type; public string date; public string conv; public int flags; public IntPtr orig; public int nRecips; public IntPtr recips; public int nFiles; public IntPtr files; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct Dosya { public int reserved; public int flags; public int position; public string path; public string name; public IntPtr type; }
  [DllImport("MAPI32.DLL", CharSet = CharSet.Unicode)] static extern int MAPISendMailW(IntPtr session, IntPtr hwnd, [In] Msg m, int flags, int reserved);
  public static int Gonder(string subject, string body, string[] files) {
    int size = Marshal.SizeOf(typeof(Dosya)); IntPtr p = Marshal.AllocHGlobal(size * files.Length);
    try {
      for (int i = 0; i < files.Length; i++) { Dosya d = new Dosya(); d.position = -1; d.path = files[i]; d.name = System.IO.Path.GetFileName(files[i]); Marshal.StructureToPtr(d, new IntPtr(p.ToInt64() + i * size), false); }
      Msg m = new Msg(); m.subject = subject; m.body = body; m.nFiles = files.Length; m.files = p;
      return MAPISendMailW(IntPtr.Zero, IntPtr.Zero, m, 0x00000008 | 0x00000001, 0);
    } finally { Marshal.FreeHGlobal(p); }
  }
}
'@
  $r = [MarsPosta]::Gonder([string]$req.subject, [string]$req.body, [string[]]@($req.files))
  Say @{ ok = ($r -eq 0 -or $r -eq 1); code = $r; via = 'mapi' }
} catch { Say @{ ok = $false; err = [string]$_.Exception.Message } }
