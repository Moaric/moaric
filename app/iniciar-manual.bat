@echo off
title Moaric (modo manual, para diagnostico)
cd /d "%~dp0"
echo Modo manual do Moaric, com janela preta para diagnostico.
echo No dia a dia, use o atalho Moaric: um clique, sem esta janela.
echo Depois que aparecer o endereco, abra http://127.0.0.1:3210
echo Para parar, feche esta janela.
echo.
node server.mjs
if errorlevel 1 (
  echo.
  echo Algo deu errado ao iniciar. Leia a mensagem acima.
  echo Se disser que a porta esta ocupada, o Moaric ja esta aberto:
  echo clique no atalho Moaric para abrir a janela.
  echo.
  pause
)
