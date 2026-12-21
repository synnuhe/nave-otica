# NAVE Impressoras: programa invisivel do computador da loja.
# Busca na fila do NAVE (banco) a via do cliente e a ficha do laboratorio e imprime direto na impressora certa.
param([switch]$Teste)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Drawing
$DIR = Join-Path $env:LOCALAPPDATA 'NaveImpressoras'
$URL = 'https://ypysfxtfwxjsnwfktivj.supabase.co'
$KEY = 'sb_publishable_L87sv-fJFhAFZcOyHVybbw_F1L-4A11'
$VERSAO = '2'
$cfg = Get-Content (Join-Path $DIR 'config.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$sec = Get-Content (Join-Path $DIR 'senha.dat') | ConvertTo-SecureString
$SENHA = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))

function Log($m) {
  $f = Join-Path $DIR 'log.txt'
  try { if ((Test-Path $f) -and (Get-Item $f).Length -gt 1MB) { Move-Item $f ($f + '.old') -Force } } catch {}
  Add-Content $f ('{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $m) -Encoding UTF8
}

# ---------- login (conta so da impressora) ----------
$script:tok = $null; $script:exp = [datetime]::MinValue; $script:ref = $null
function Entrar($corpo, $tipo) {
  $b = [Text.Encoding]::UTF8.GetBytes(($corpo | ConvertTo-Json -Compress))
  $j = Invoke-RestMethod -Method Post -Uri "$URL/auth/v1/token?grant_type=$tipo" -Headers @{ apikey = $KEY } -ContentType 'application/json' -Body $b
  $script:tok = $j.access_token; $script:ref = $j.refresh_token; $script:exp = (Get-Date).AddSeconds([int]$j.expires_in)
}
function Token {
  if ($script:tok -and (Get-Date) -lt $script:exp.AddMinutes(-3)) { return $script:tok }
  if ($script:ref) { try { Entrar @{ refresh_token = $script:ref } 'refresh_token'; return $script:tok } catch { $script:ref = $null } }
  Entrar @{ email = $cfg.email; password = $SENHA } 'password'
  return $script:tok
}
function Api($metodo, $caminho, $corpo, $prefer) {
  $h = @{ apikey = $KEY; Authorization = 'Bearer ' + (Token) }
  if ($prefer) { $h['Prefer'] = $prefer }
  $p = @{ Method = $metodo; Uri = "$URL/rest/v1/$caminho"; Headers = $h; ContentType = 'application/json; charset=utf-8' }
  if ($null -ne $corpo) { $p['Body'] = [Text.Encoding]::UTF8.GetBytes(($corpo | ConvertTo-Json -Compress)) }
  return Invoke-RestMethod @p
}

# ---------- impressao ----------
function Imagens($dado) {
  $lista = @()
  if ($dado.StartsWith('[')) { $lista = @($dado | ConvertFrom-Json) } else { $lista = @($dado) }
  foreach ($u in $lista) {
    $bytes = [Convert]::FromBase64String($u.Substring($u.IndexOf(',') + 1))
    $ms = New-Object IO.MemoryStream (, $bytes)
    [Drawing.Image]::FromStream($ms)
  }
}
function Imprimir($impressora, $imgs, $tipo) {
  $pd = New-Object Drawing.Printing.PrintDocument
  $pd.PrinterSettings.PrinterName = $impressora
  if (-not $pd.PrinterSettings.IsValid) { throw "impressora '$impressora' nao encontrada no Windows" }
  $pd.DocumentName = 'NAVE ' + $tipo
  $pd.OriginAtMargins = $false
  $pd.DefaultPageSettings.Margins = New-Object Drawing.Printing.Margins 0, 0, 0, 0
  $script:pImgs = @($imgs); $script:pI = 0; $script:pTipo = $tipo
  if ($tipo -eq 'termica') {
    $img = $script:pImgs[0]
    $script:pH = (72 / 25.4 * 100) * $img.Height / $img.Width   # altura em 1/100 pol. para 72 mm de largura
    try { $pd.DefaultPageSettings.PaperSize = New-Object Drawing.Printing.PaperSize 'NAVE 80mm', 315, ([int]$script:pH + 60) } catch {}
  } else {
    foreach ($ps in $pd.PrinterSettings.PaperSizes) { if ($ps.Kind -eq [Drawing.Printing.PaperKind]::A4) { $pd.DefaultPageSettings.PaperSize = $ps; break } }
  }
  $pd.add_PrintPage({
    param($s, $e)
    $hx = $e.PageSettings.HardMarginX; $hy = $e.PageSettings.HardMarginY; $pa = $e.PageSettings.PrintableArea
    $script:pDiag = ('pa=' + [int]$pa.X + ',' + [int]$pa.Y + ',' + [int]$pa.Width + 'x' + [int]$pa.Height + ' hm=' + [int]$hx + ',' + [int]$hy + ' papel=' + $e.PageSettings.PaperSize.PaperName + ' ' + $e.PageSettings.PaperSize.Width + 'x' + $e.PageSettings.PaperSize.Height)
    $e.Graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    if ($script:pTipo -eq 'termica') {
      $larg = [Math]::Min([double]$pa.Width, 72 / 25.4 * 100); if ($larg -le 0) { $larg = 72 / 25.4 * 100 }
      $w = [double]$cfg.largura_mm / 25.4 * 100; if (-not $cfg.largura_mm) { $w = 66 / 25.4 * 100 }
      if ($w -gt $larg) { $w = $larg }
      $x = ($larg - $w) / 2 + [double]$(if ($cfg.desloca_mm) { $cfg.desloca_mm / 25.4 * 100 } else { 0 })
      $h = $w * $script:pImgs[0].Height / $script:pImgs[0].Width
      $e.Graphics.DrawImage($script:pImgs[0], [single]$x, [single]0, [single]$w, [single]$h)
      $e.HasMorePages = $false
    } else {
      $e.Graphics.DrawImage($script:pImgs[$script:pI], [single](0 - $hx), [single](0 - $hy), [single]827, [single]1169)
      $script:pI++
      $e.HasMorePages = ($script:pI -lt $script:pImgs.Count)
    }
  })
  $pd.Print()
  $pd.Dispose()
  foreach ($i in $script:pImgs) { $i.Dispose() }
}
function ImagemTeste($tipo) {
  if ($tipo -eq 'termica') { $w = 576; $h = 300 } else { $w = 1240; $h = 1754 }
  $bmp = New-Object Drawing.Bitmap $w, $h
  $g = [Drawing.Graphics]::FromImage($bmp); $g.Clear([Drawing.Color]::White)
  $f1 = New-Object Drawing.Font 'Arial', ([single]($w / 16)), ([Drawing.FontStyle]::Bold); $f2 = New-Object Drawing.Font 'Arial', ([single]($w / 30))
  $g.DrawString('NAVE - TESTE', $f1, [Drawing.Brushes]::Black, 20, 30)
  $g.DrawString(('Impressora: ' + $(if ($tipo -eq 'termica') { 'termica (via do cliente)' } else { 'Brother (ficha do laboratorio)' })), $f2, [Drawing.Brushes]::Black, 20, ($w / 16 + 60))
  $g.DrawString((Get-Date).ToString('dd/MM/yyyy HH:mm'), $f2, [Drawing.Brushes]::Black, 20, ($w / 16 + 60 + $w / 22))
  $g.Dispose(); return $bmp
}

if ($Teste) {
  foreach ($t in @('termica', 'ficha')) {
    $nome = $cfg.$t
    if ($nome) { try { Imprimir $nome @(ImagemTeste $t) $t; Write-Host "  Teste enviado para: $nome" } catch { Write-Host "  ERRO em $nome : $($_.Exception.Message)" } }
  }
  exit
}

# ---------- uma copia so ----------
$mx = New-Object Threading.Mutex($false, 'Local\NaveImpressoras')
if (-not $mx.WaitOne(0)) { exit }
Log "iniciado (versao $VERSAO) termica='$($cfg.termica)' ficha='$($cfg.ficha)'"

$ultBatida = [datetime]::MinValue; $ultVersao = [datetime]::MinValue
function Atualiza {
  if ($env:NAVE_INICIADOR) { return }  # auditoria 21/12/2026: rodando pelo iniciador com assinatura, quem atualiza e ele (com verificacao)
  try {
    $novo = (Invoke-WebRequest -UseBasicParsing -Uri ('https://app.navelitz.com.br/nave-impressoras.ps1?x=' + [guid]::NewGuid())).Content
    if ($novo -is [byte[]]) { $novo = [Text.Encoding]::UTF8.GetString($novo) }
    $m = [regex]::Match($novo, "\`$VERSAO = '([^']+)'")
    if ($m.Success -and $m.Groups[1].Value -ne $VERSAO -and $novo.Length -gt 2000) {
      $arq = Join-Path $DIR 'nave-impressoras.ps1'
      [IO.File]::WriteAllText($arq, $novo.TrimStart([char]0xFEFF), (New-Object Text.UTF8Encoding $true))
      Log "atualizando para a versao $($m.Groups[1].Value)"
      $mx.ReleaseMutex(); $mx.Dispose()
      Start-Process (Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe') -ArgumentList ('-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $arq + '"') -WindowStyle Hidden
      exit
    }
  } catch { Log ('sem atualizacao: ' + $_.Exception.Message) }
}
while ($true) {
  if (((Get-Date) - $ultVersao).TotalMinutes -ge 10) { $ultVersao = Get-Date; Atualiza }
  try {
    if (((Get-Date) - $ultBatida).TotalSeconds -ge 30) {
      foreach ($t in @('termica', 'ficha')) { if ($cfg.$t) { Api 'POST' 'estacoes_impressao?on_conflict=impressora' @{ impressora = $t; visto_em = (Get-Date).ToUniversalTime().ToString('o'); computador = $env:COMPUTERNAME; versao = "programa $VERSAO" } 'resolution=merge-duplicates,return=minimal' | Out-Null } }
      $ultBatida = Get-Date
    }
    $L = @(Api 'GET' 'impressoes?select=id,impressora,os,criado_em&status=eq.pendente&impressora=in.(termica,ficha)&order=id.asc&limit=5' $null $null)
    foreach ($j in $L) {
      if (-not $j) { continue }
      $nome = $cfg.($j.impressora)
      if (-not $nome) { continue }
      if (((Get-Date).ToUniversalTime() - ([datetime]$j.criado_em).ToUniversalTime()).TotalHours -gt 2) { Api 'PATCH' "impressoes?id=eq.$($j.id)" @{ status = 'expirado' } $null | Out-Null; continue }
      $peg = @(Api 'PATCH' "impressoes?id=eq.$($j.id)&status=eq.pendente" @{ status = 'imprimindo' } 'return=representation')
      if (-not $peg -or -not $peg[0]) { continue }
      try {
        Imprimir $nome @(Imagens $peg[0].imagem) $j.impressora
        Api 'PATCH' "impressoes?id=eq.$($j.id)" @{ status = 'impresso'; impresso_em = (Get-Date).ToUniversalTime().ToString('o'); diag = "v$VERSAO $nome $script:pDiag" } $null | Out-Null
        Log "impresso #$($j.id) $($j.os) em $nome"
      } catch {
        $msg = $_.Exception.Message
        Api 'PATCH' "impressoes?id=eq.$($j.id)" @{ status = 'erro'; erro = $msg } $null | Out-Null
        Log "ERRO #$($j.id) $($j.os): $msg"
      }
    }
  } catch { Log ("sem conexao: " + $_.Exception.Message); Start-Sleep -Seconds 8 }
  Start-Sleep -Seconds 2
}
