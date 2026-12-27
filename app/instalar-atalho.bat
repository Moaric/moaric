@echo off
title Moaric - criar atalho
cd /d "%~dp0"
echo Criando o atalho Moaric na area de trabalho e no menu Iniciar...
cscript //nologo criar-atalho.vbs
if errorlevel 1 (
  echo.
  echo Algo deu errado ao criar o atalho. Mande um print desta janela para a Luna.
  echo.
  pause
  exit /b 1
)
echo.
echo Pronto. Agora e um clique no atalho Moaric, sem janela preta.
echo O atalho antigo Agente foi removido e o icone novo (moaric.ico) aplicado.
echo Se o icone antigo ainda aparecer na barra de tarefas, desafixe o antigo
echo (botao direito - Desafixar da barra de tarefas) e fixe o atalho Moaric novo.
echo Para fixar na barra de tarefas: clique com o botao direito no atalho
echo Moaric da area de trabalho e escolha "Fixar na barra de tarefas"
echo (no Windows 11 pode estar em "Mostrar mais opcoes").
echo.
pause
