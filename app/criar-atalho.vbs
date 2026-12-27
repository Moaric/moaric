Option Explicit
' Cria o atalho "Moaric" na area de trabalho e no menu Iniciar, e remove o
' atalho antigo "Agente" se existir. Icone em moaric.ico (nome novo para
' furar o cache de icones do Windows). Rodar uma vez apos atualizar.
Dim shell, fso, appDir, destinos, d, atalho
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
appDir = fso.GetParentFolderName(WScript.ScriptFullName)
destinos = Array(shell.SpecialFolders("Desktop"), shell.SpecialFolders("Programs"))
For Each d In destinos
  If fso.FileExists(d & "\Agente.lnk") Then fso.DeleteFile d & "\Agente.lnk", True
  If fso.FileExists(d & "\Moaric.lnk") Then fso.DeleteFile d & "\Moaric.lnk", True
  Set atalho = shell.CreateShortcut(d & "\Moaric.lnk")
  atalho.TargetPath = shell.ExpandEnvironmentStrings("%SystemRoot%") & "\System32\wscript.exe"
  atalho.Arguments = """" & appDir & "\abrir-agente.vbs"""
  atalho.WorkingDirectory = appDir
  atalho.IconLocation = appDir & "\moaric.ico,0"
  atalho.Description = "Moaric - Ele ajuda. Voce aprova. Um clique, sem janela preta"
  atalho.Save
Next
WScript.Echo "Atalho Moaric criado na area de trabalho e no menu Iniciar."
