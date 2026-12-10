# Instalador do NAVE Impressoras (roda uma vez no computador da loja)
$ErrorActionPreference = 'Stop'
try {
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Drawing
$Host.UI.RawUI.WindowTitle = 'Instalar NAVE Impressoras'
$DIR = Join-Path $env:LOCALAPPDATA 'NaveImpressoras'
New-Item -ItemType Directory -Force -Path $DIR | Out-Null
Write-Host ''
Write-Host '  NAVE Impressoras - instalacao' -ForegroundColor Cyan
Write-Host '  ------------------------------'
# para a versao antiga, se estiver rodando
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*\NaveImpressoras\nave-impressoras.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Invoke-WebRequest -UseBasicParsing -Uri ('https://app.navelitz.com.br/nave-impressoras.ps1?x=' + [guid]::NewGuid()) -OutFile (Join-Path $DIR 'nave-impressoras.ps1')

$imps = @([Drawing.Printing.PrinterSettings]::InstalledPrinters)
Write-Host ''
Write-Host '  Impressoras deste computador:'
for ($i = 0; $i -lt $imps.Count; $i++) { Write-Host ('   ' + ($i + 1) + ') ' + $imps[$i]) }
function Escolhe($titulo, $padrao) {
  $sug = 0; for ($i = 0; $i -lt $imps.Count; $i++) { if ($imps[$i] -match $padrao) { $sug = $i + 1; break } }
  while ($true) {
    $r = Read-Host ("  Numero da impressora para " + $titulo + $(if ($sug) { " [Enter = $sug]" } else { '' }))
    if (-not $r -and $sug) { return $imps[$sug - 1] }
    if ($r -match '^\d+$' -and [int]$r -ge 1 -and [int]$r -le $imps.Count) { return $imps[[int]$r - 1] }
  }
}
Write-Host ''
$termica = Escolhe 'a VIA DO CLIENTE (termica Bematech)' 'MP-4200|Bematech|4200'
$ficha = Escolhe 'a FICHA DO LABORATORIO (Brother DCP-8157DN)' $(if ($imps -match '8157') { '8157' } else { 'Brother' })
@{ email = 'impressora@navelitz.com.br'; termica = $termica; ficha = $ficha } | ConvertTo-Json | Set-Content (Join-Path $DIR 'config.json') -Encoding UTF8

$KEY = 'sb_publishable_L87sv-fJFhAFZcOyHVybbw_F1L-4A11'
$jaTem = $false
$sd = Join-Path $DIR 'senha.dat'
if (Test-Path $sd) { try {
  $s0 = Get-Content $sd | ConvertTo-SecureString; $p0 = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s0))
  $b0 = [Text.Encoding]::UTF8.GetBytes((@{ email = 'impressora@navelitz.com.br'; password = $p0 } | ConvertTo-Json -Compress))
  Invoke-RestMethod -Method Post -Uri 'https://ypysfxtfwxjsnwfktivj.supabase.co/auth/v1/token?grant_type=password' -Headers @{ apikey = $KEY } -ContentType 'application/json' -Body $b0 | Out-Null
  $jaTem = $true; $p0 = $null; Write-Host ''; Write-Host '  Senha da impressora ja guardada neste computador.' -ForegroundColor Green } catch {} }
while (-not $jaTem) {
  Write-Host ''
  $sec = Read-Host '  Senha da impressora (impressora@navelitz.com.br)' -AsSecureString
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
  try {
    $b = [Text.Encoding]::UTF8.GetBytes((@{ email = 'impressora@navelitz.com.br'; password = $plain } | ConvertTo-Json -Compress))
    Invoke-RestMethod -Method Post -Uri 'https://ypysfxtfwxjsnwfktivj.supabase.co/auth/v1/token?grant_type=password' -Headers @{ apikey = $KEY } -ContentType 'application/json' -Body $b | Out-Null
    $sec | ConvertFrom-SecureString | Set-Content (Join-Path $DIR 'senha.dat')
    Write-Host '  Senha conferida.' -ForegroundColor Green; break
  } catch { Write-Host '  Senha nao aceita. Tente de novo.' -ForegroundColor Yellow }
}
$plain = $null

# liga sozinho com o Windows, sem janela
$ps = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
$arg = '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + (Join-Path $DIR 'nave-impressoras.ps1') + '"'
$w = New-Object -ComObject WScript.Shell
foreach ($p in @((Join-Path ([Environment]::GetFolderPath('Startup')) 'NAVE Impressoras.lnk'), (Join-Path ([Environment]::GetFolderPath('Desktop')) 'NAVE Impressoras (religar).lnk'))) {
  $l = $w.CreateShortcut($p); $l.TargetPath = $ps; $l.Arguments = $arg; $l.WindowStyle = 7; $l.IconLocation = 'shell32.dll,16'; $l.Save()
}
# remove os atalhos antigos do Chrome, se existirem
foreach ($n in @('NAVE Impressoras.lnk', 'NAVE Impressoras - configurar.lnk')) { $f = Join-Path ([Environment]::GetFolderPath('Desktop')) $n; if (Test-Path $f) { Remove-Item $f -Force } }
Start-Process $ps -ArgumentList $arg -WindowStyle Hidden
Write-Host ''
Write-Host '  Pronto! O NAVE Impressoras ja esta ligado (invisivel) e liga sozinho com o Windows.' -ForegroundColor Green
Write-Host ("  Via do cliente  -> " + $termica)
Write-Host ("  Ficha do lab.   -> " + $ficha)
Write-Host ''
$t = Read-Host '  Imprimir uma folha de teste nas duas impressoras agora? (S/N)'
if ($t -match '^[sS]') { & $ps -NoProfile -ExecutionPolicy Bypass -File (Join-Path $DIR 'nave-impressoras.ps1') -Teste }
Write-Host ''
Read-Host '  Aperte Enter para fechar'
} catch {
  Write-Host ''
  Write-Host ('  ERRO: ' + $_.Exception.Message) -ForegroundColor Red
  Write-Host '  Tire uma foto desta tela e mande para o Claude.'
  Read-Host '  Aperte Enter para fechar'
}
