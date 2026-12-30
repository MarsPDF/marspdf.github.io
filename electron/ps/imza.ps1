# Windows sertifika deposu ve akilli kart ile imza. Girdi: {op:'list'} | {op:'sign',thumb,data,hash} | {op:'trust',certs:[b64]}
param([string]$f)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$req = [IO.File]::ReadAllText($f, [Text.Encoding]::UTF8) | ConvertFrom-Json
function Say($o) { [Console]::Out.WriteLine((ConvertTo-Json -InputObject $o -Compress -Depth 6)); [Console]::Out.Flush() }
Add-Type -AssemblyName System.Core
$X = 'System.Security.Cryptography.X509Certificates.'
function Chain($c, $extra) {
  $ch = New-Object ($X + 'X509Chain'); $ch.ChainPolicy.RevocationMode = [Security.Cryptography.X509Certificates.X509RevocationMode]::NoCheck
  foreach ($e in $extra) { [void]$ch.ChainPolicy.ExtraStore.Add($e) }
  $ok = $ch.Build($c); $st = @(); foreach ($s in $ch.ChainStatus) { $st += [string]$s.Status }
  $l = @(); foreach ($e in $ch.ChainElements) { $l += [Convert]::ToBase64String($e.Certificate.RawData) }
  return @{ ok = $ok; status = @($st); chain = @($l) }
}
function Open-Store { $s = New-Object ($X + 'X509Store') -ArgumentList 'My', 'CurrentUser'; $s.Open([Security.Cryptography.X509Certificates.OpenFlags]::ReadOnly); return ,$s }
try {
  if ($req.op -eq 'trust') {
    $l = @(); foreach ($b in $req.certs) { $l += New-Object ($X + 'X509Certificate2') -ArgumentList (,[Convert]::FromBase64String($b)) }
    Say (Chain $l[0] $l); exit
  }
  $st = Open-Store
  if ($req.op -eq 'list') {
    $l = @()
    foreach ($c in $st.Certificates) {
      if (-not $c.HasPrivateKey) { continue }
      $l += @{ thumb = $c.Thumbprint; der = [Convert]::ToBase64String($c.RawData); name = $c.GetNameInfo([Security.Cryptography.X509Certificates.X509NameType]::SimpleName, $false); issuer = $c.GetNameInfo([Security.Cryptography.X509Certificates.X509NameType]::SimpleName, $true); to = $c.NotAfter.ToUniversalTime().ToString('o'); from = $c.NotBefore.ToUniversalTime().ToString('o') }
    }
    Say @{ certs = @($l) }; exit
  }
  $c = $null; foreach ($q in $st.Certificates) { if ($q.Thumbprint -eq $req.thumb) { $c = $q; break } }
  if ($null -eq $c) { Say @{ err = 'Sertifika bulunamadi.'; code = 'yok' }; exit }
  $data = [Convert]::FromBase64String($req.data); $h = New-Object Security.Cryptography.HashAlgorithmName -ArgumentList $req.hash
  $rsa = [Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($c)
  if ($null -ne $rsa) { $sig = $rsa.SignData($data, $h, [Security.Cryptography.RSASignaturePadding]::Pkcs1); $kind = 'rsa' }
  else {
    $ec = [Security.Cryptography.X509Certificates.ECDsaCertificateExtensions]::GetECDsaPrivateKey($c)
    if ($null -eq $ec) { Say @{ err = 'Bu sertifikanin anahtari kullanilamiyor.'; code = 'anahtar' }; exit }
    $sig = $ec.SignData($data, $h); $kind = 'ec'
  }
  $r = Chain $c @(); Say @{ sig = [Convert]::ToBase64String($sig); kind = $kind; chain = $r.chain }
} catch { $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }; Say @{ err = [string]$e.Message; hr = $e.HResult } }
