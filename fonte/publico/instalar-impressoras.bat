@echo off
title Instalar NAVE Impressoras
echo.
echo  Instalando as impressoras do NAVE (termica e Brother)...
echo.
set "CH=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CH%" set "CH=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CH%" set "CH=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not exist "%CH%" (echo  Google Chrome nao encontrado. Instale o Chrome e rode de novo. & pause & exit /b)
set "PS=powershell -NoProfile -ExecutionPolicy Bypass -Command"
set "DIR=%LocalAppData%\NaveImpressoras"
if not exist "%DIR%" mkdir "%DIR%"
rem --- script que abre as duas janelas (cada impressora com seu perfil; o Chrome lembra a impressora de cada uma)
> "%DIR%\abrir.bat" echo @echo off
>> "%DIR%\abrir.bat" echo start "" "%CH%" --user-data-dir="%LocalAppData%\NaveTermica" %%1 --no-first-run --new-window "https://app.navelitz.com.br/impressora.html?i=termica"
>> "%DIR%\abrir.bat" echo start "" "%CH%" --user-data-dir="%LocalAppData%\NaveBrother" %%1 --no-first-run --new-window "https://app.navelitz.com.br/impressora.html?i=ficha"
rem --- atalhos: area de trabalho (dia a dia e configurar) e inicializacao do Windows (abre sozinho ao ligar)
%PS% "$w=New-Object -ComObject WScript.Shell; $d=[Environment]::GetFolderPath('Desktop'); $s=[Environment]::GetFolderPath('Startup'); $ico='%CH%,0';" ^
 "foreach($p in @(\"$d\NAVE Impressoras.lnk\",\"$s\NAVE Impressoras.lnk\")){$l=$w.CreateShortcut($p);$l.TargetPath='%DIR%\abrir.bat';$l.Arguments='--kiosk-printing';$l.WindowStyle=7;$l.IconLocation=$ico;$l.Save()};" ^
 "$l=$w.CreateShortcut(\"$d\NAVE Impressoras - configurar.lnk\");$l.TargetPath='%DIR%\abrir.bat';$l.Arguments='--no-default-browser-check';$l.WindowStyle=7;$l.IconLocation=$ico;$l.Save()"
echo  Pronto! Atalhos criados na area de trabalho:
echo    - NAVE Impressoras - configurar  (usar so na primeira vez)
echo    - NAVE Impressoras               (dia a dia; tambem abre sozinho ao ligar o computador)
echo.
echo  Agora vai abrir o modo CONFIGURAR. Em cada janela: digite a senha da impressora,
echo  clique em "Imprimir teste" e escolha a impressora certa.
echo.
pause
call "%DIR%\abrir.bat" --no-default-browser-check
