# NAVE Impressoras — INICIADOR com assinatura (proposta da auditoria, 21/12/2026). NAO PUBLICADO AINDA.
# Mesmas regras de verificador.py (testadas em Python). Este .ps1 precisa ser testado num Windows na homologacao.
# E o UNICO arquivo confiavel instalado no PC da loja: tem a chave PUBLICA. Antes de cada execucao confere a assinatura e o sha256
# do programa; so atualiza com pacote assinado, de versao maior que a maior ja vista (anti-downgrade), trocando os arquivos so depois
# de conferir tudo; se a versao nova cair 3 vezes em menos de 2 minutos, volta para a anterior e marca a nova como ruim.
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$DIR = Join-Path $env:LOCALAPPDATA 'NaveImpressoras'
$SITE = 'https://app.navelitz.com.br/impressoras/'
$CHAVE_PUBLICA = '__CHAVE_PUBLICA_XML__'   # colado pelo assinar.py --chave-publica-xml (so a publica; a privada fica fora de tudo)
$PROG = 'nave-impressoras'

function Log($m) { Add-Content (Join-Path $DIR 'iniciador.log') ('{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $m) -Encoding UTF8 }
function Le($n) { $p = Join-Path $DIR $n; if (Test-Path $p) { return [IO.File]::ReadAllBytes($p) } return $null }
function GravaAtomico($n, [byte[]]$dados) {
  $p = Join-Path $DIR $n; $t = $p + '.tmp'
  [IO.File]::WriteAllBytes($t, $dados)
  if (Test-Path $p) { [IO.File]::Replace($t, $p, $null) } else { [IO.File]::Move($t, $p) }
}
function Estado { $b = Le 'estado.json'; if ($b) { return ([Text.Encoding]::UTF8.GetString($b) | ConvertFrom-Json) } return [pscustomobject]@{ maior_versao = 0; pendente = $false; falhas = 0; ruins = @(); nova = 0 } }
function GravaEstado($e) { GravaAtomico 'estado.json' ([Text.Encoding]::UTF8.GetBytes(($e | ConvertTo-Json -Compress))) }
function Sha256Hex([byte[]]$b) { $h = [Security.Cryptography.SHA256]::Create(); return (($h.ComputeHash($b) | ForEach-Object { $_.ToString('x2') }) -join '') }

function ConfereAssinatura([byte[]]$manifesto, [string]$assinaturaB64) {
  try {
    $rsa = New-Object Security.Cryptography.RSACryptoServiceProvider
    $rsa.FromXmlString($CHAVE_PUBLICA)
    return $rsa.VerifyData($manifesto, 'SHA256', [Convert]::FromBase64String($assinaturaB64.Trim()))
  } catch { return $false }
}
# devolve @(ok, motivo, manifesto) — mesmas regras de confere_pacote em verificador.py
function ConferePacote([byte[]]$manifesto, [string]$assinatura, [byte[]]$script, [int]$maior, $ruins, [bool]$aceitarIgual) {
  if (-not $manifesto -or -not $assinatura -or -not $script) { return @($false, 'faltando', $null) }
  if (-not (ConfereAssinatura $manifesto $assinatura)) { return @($false, 'assinatura', $null) }
  try { $m = [Text.Encoding]::UTF8.GetString($manifesto) | ConvertFrom-Json } catch { return @($false, 'manifesto', $null) }
  if ($m.programa -ne $PROG -or -not ($m.versao -is [int] -or $m.versao -is [long])) { return @($false, 'manifesto', $m) }
  if ($m.versao -lt $maior -or ($m.versao -eq $maior -and -not $aceitarIgual)) { return @($false, 'versao_antiga', $m) }
  if (@($ruins) -contains $m.versao) { return @($false, 'versao_ruim', $m) }
  if ($script.Length -ne $m.tamanho) { return @($false, 'tamanho', $m) }
  if ((Sha256Hex $script) -ne $m.sha256) { return @($false, 'sha256', $m) }
  return @($true, 'ok', $m)
}
function VoltaAnterior($motivo) {
  $e = Estado
  foreach ($par in @(@('nave-impressoras.anterior.ps1', 'nave-impressoras.ps1'), @('anterior.json', 'atual.json'), @('anterior.json.sig', 'atual.json.sig'))) { $d = Le $par[0]; if ($d) { GravaAtomico $par[1] $d } }
  $ruins = @($e.ruins); if ($motivo -eq 'falhou_3x' -and $e.nova -and -not ($ruins -contains $e.nova)) { $ruins += $e.nova }
  try { $mv = ([Text.Encoding]::UTF8.GetString((Le 'atual.json')) | ConvertFrom-Json).versao } catch { $mv = $e.maior_versao }
  GravaEstado ([pscustomobject]@{ maior_versao = $mv; pendente = $false; falhas = 0; ruins = $ruins; nova = 0; motivo = $motivo }); Log "voltou para a versao anterior ($motivo)"
}
function QualExecutar {
  $e = Estado
  $r = ConferePacote (Le 'atual.json') ([Text.Encoding]::UTF8.GetString((Le 'atual.json.sig'))) (Le 'nave-impressoras.ps1') $e.maior_versao $e.ruins $true
  if ($r[0]) { return $true }
  if ($e.pendente) {
    $r2 = ConferePacote (Le 'anterior.json') ([Text.Encoding]::UTF8.GetString((Le 'anterior.json.sig'))) (Le 'nave-impressoras.anterior.ps1') 0 @() $true
    if ($r2[0]) { VoltaAnterior ('arquivo_atual_' + $r[1]); return $true }
  }
  Log ("NAO EXECUTA: o programa no disco nao confere com a assinatura (" + $r[1] + ")"); return $false
}
function Atualiza {
  try {
    $q = '?x=' + [guid]::NewGuid()
    $man = (Invoke-WebRequest -UseBasicParsing -Uri ($SITE + 'atual.json' + $q)).Content; if ($man -is [string]) { $man = [Text.Encoding]::UTF8.GetBytes($man) }
    $sig = (Invoke-WebRequest -UseBasicParsing -Uri ($SITE + 'atual.json.sig' + $q)).Content; if ($sig -is [byte[]]) { $sig = [Text.Encoding]::ASCII.GetString($sig) }
    $e = Estado
    $pre = ConferePacote $man $sig ([byte[]]@(0)) $e.maior_versao $e.ruins $false
    if (-not $pre[0] -and $pre[1] -ne 'tamanho') { if ($pre[1] -ne 'versao_antiga') { Log ('atualizacao recusada: ' + $pre[1]) }; return $false }
    $scr = (Invoke-WebRequest -UseBasicParsing -Uri ($SITE + 'nave-impressoras.ps1' + $q)).Content; if ($scr -is [string]) { $scr = [Text.Encoding]::UTF8.GetBytes($scr) }
    $r = ConferePacote $man $sig $scr $e.maior_versao $e.ruins $false
    if (-not $r[0]) { Log ('atualizacao recusada: ' + $r[1]); return $false }
    foreach ($par in @(@('nave-impressoras.ps1', 'nave-impressoras.anterior.ps1'), @('atual.json', 'anterior.json'), @('atual.json.sig', 'anterior.json.sig'))) { $d = Le $par[0]; if ($d) { GravaAtomico $par[1] $d } }
    $e.pendente = $true; $e.falhas = 0; $e | Add-Member -Force nova $r[2].versao; GravaEstado $e          # marca antes de trocar
    GravaAtomico 'nave-impressoras.ps1' $scr
    GravaAtomico 'atual.json.sig' ([Text.Encoding]::ASCII.GetBytes($sig)); GravaAtomico 'atual.json' $man
    $e.maior_versao = $r[2].versao; GravaEstado $e
    Log ('atualizado para a versao ' + $r[2].versao); return $true
  } catch { Log ('sem atualizacao: ' + $_.Exception.Message); return $false }
}

New-Item -ItemType Directory -Force -Path $DIR | Out-Null
$mx = New-Object Threading.Mutex($false, 'Local\NaveImpressorasIniciador'); if (-not $mx.WaitOne(0)) { exit }
$ps = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
$ultVersao = [datetime]::MinValue
while ($true) {
  if (-not (QualExecutar)) { Start-Sleep -Seconds 300; if (Atualiza) { continue }; continue }
  $env:NAVE_INICIADOR = '1'   # o programa nao se atualiza sozinho quando roda por aqui
  $inicio = Get-Date; $trocou = $false
  $p = Start-Process $ps -ArgumentList ('-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + (Join-Path $DIR 'nave-impressoras.ps1') + '"') -WindowStyle Hidden -PassThru
  while (-not $p.HasExited) {
    Start-Sleep -Seconds 10
    $e = Estado
    if ($e.pendente -and ((Get-Date) - $inicio).TotalSeconds -ge 300) { $e.pendente = $false; $e.falhas = 0; GravaEstado $e; Log 'versao nova confirmada' }
    if (((Get-Date) - $ultVersao).TotalMinutes -ge 10) { $ultVersao = Get-Date; if (Atualiza) { $trocou = $true; Stop-Process -Id $p.Id -Force; break } }
  }
  $durou = ((Get-Date) - $inicio).TotalSeconds; $e = Estado
  if ($e.pendente -and -not $trocou -and $durou -lt 120) { $e.falhas = [int]$e.falhas + 1; GravaEstado $e; if ($e.falhas -ge 3) { VoltaAnterior 'falhou_3x' } }
  Start-Sleep -Seconds 5
}
