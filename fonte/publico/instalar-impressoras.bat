@echo off
title Instalar NAVE Impressoras
set "T=%TEMP%\instalar-nave-impressoras.ps1"
powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol='Tls12'; Invoke-WebRequest -UseBasicParsing -Uri ('https://app.navelitz.com.br/instalar-impressoras.ps1?x='+[guid]::NewGuid()) -OutFile '%T%'"
if not exist "%T%" (echo Sem internet ou site fora do ar. Tente de novo. & pause & exit /b)
powershell -NoProfile -ExecutionPolicy Bypass -File "%T%"
if errorlevel 1 pause
