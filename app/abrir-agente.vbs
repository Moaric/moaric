Option Explicit
' Moaric - abertura de um clique (v0.4.8)
' Sobe o servidor escondido, acorda o Ollama se preciso e abre a janela do app.
' Nao baixa nem instala nada. Registro em abertura.log, ao lado deste arquivo.

Dim shell, fso, appDir, logPath, URL_APP, URL_OLLAMA
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
appDir = fso.GetParentFolderName(WScript.ScriptFullName)
logPath = appDir & "\abertura.log"
URL_APP = "http://127.0.0.1:3210"
URL_OLLAMA = "http://127.0.0.1:11434"

Sub Log(msg)
  On Error Resume Next
  Dim f
  If fso.FileExists(logPath) Then
    If fso.GetFile(logPath).Size > 262144 Then fso.DeleteFile logPath, True
  End If
  Set f = fso.OpenTextFile(logPath, 8, True)
  f.WriteLine Now & " | " & msg
  f.Close
  On Error GoTo 0
End Sub

Function HttpGet(url)
  On Error Resume Next
  Dim http
  Set http = CreateObject("WinHttp.WinHttpRequest.5.1")
  http.SetTimeouts 400, 400, 1500, 1500
  http.Open "GET", url, False
  http.Send
  If Err.Number <> 0 Then
    HttpGet = ""
  ElseIf http.Status = 200 Then
    HttpGet = http.ResponseText
  Else
    HttpGet = ""
  End If
  On Error GoTo 0
End Function

Function AgenteAberto()
  AgenteAberto = (InStr(HttpGet(URL_APP & "/api/saude"), "agente-marcio") > 0)
End Function

Function OllamaAberto()
  OllamaAberto = (InStr(HttpGet(URL_OLLAMA & "/api/version"), "version") > 0)
End Function

Function PrimeiroExistente(caminhos)
  Dim c
  PrimeiroExistente = ""
  For Each c In caminhos
    If c <> "" And fso.FileExists(c) Then
      PrimeiroExistente = c
      Exit Function
    End If
  Next
End Function

Function AcordarOllama()
  ' Retorna True se o Ollama estiver respondendo no fim.
  If OllamaAberto() Then
    Log "Ollama ja estava aberto."
    AcordarOllama = True
    Exit Function
  End If
  Dim local, prog, prog86, exe, i
  local = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%")
  prog = shell.ExpandEnvironmentStrings("%ProgramFiles%")
  prog86 = shell.ExpandEnvironmentStrings("%ProgramFiles(x86)%")
  exe = PrimeiroExistente(Array( _
    local & "\Programs\Ollama\ollama app.exe", _
    local & "\Programs\Ollama\ollama.exe", _
    prog & "\Ollama\ollama app.exe", _
    prog & "\Ollama\ollama.exe", _
    prog86 & "\Ollama\ollama app.exe"))
  If exe = "" Then
    Log "Ollama nao encontrado nos lugares padrao."
    AcordarOllama = False
    Exit Function
  End If
  Log "Acordando o Ollama: " & exe
  On Error Resume Next
  If InStr(LCase(exe), "ollama app.exe") > 0 Then
    shell.Run """" & exe & """", 7, False
  Else
    shell.Run """" & exe & """ serve", 0, False
  End If
  On Error GoTo 0
  For i = 1 To 30
    WScript.Sleep 500
    If OllamaAberto() Then
      Log "Ollama acordou."
      AcordarOllama = True
      Exit Function
    End If
  Next
  Log "Ollama nao respondeu a tempo."
  AcordarOllama = False
End Function

Sub AbrirJanela()
  Dim prog, prog86, local, edge
  prog = shell.ExpandEnvironmentStrings("%ProgramFiles%")
  prog86 = shell.ExpandEnvironmentStrings("%ProgramFiles(x86)%")
  local = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%")
  edge = PrimeiroExistente(Array( _
    prog86 & "\Microsoft\Edge\Application\msedge.exe", _
    prog & "\Microsoft\Edge\Application\msedge.exe", _
    local & "\Microsoft\Edge\Application\msedge.exe"))
  If edge <> "" Then
    Log "Abrindo janela do app no Edge."
    shell.Run """" & edge & """ --app=" & URL_APP & " --window-size=1320,900", 1, False
  Else
    Log "Edge nao encontrado; abrindo no navegador padrao."
    shell.Run URL_APP, 1, False
  End If
End Sub

Dim ollamaOk, i, jaEstava
Log "Clique no atalho Moaric."
jaEstava = AgenteAberto()

If jaEstava Then
  Log "Moaric ja estava aberto; nao vou subir outra copia."
Else
  ' Algo responde na porta, mas nao e o Moaric? Nao mexer em processo alheio.
  If HttpGet(URL_APP & "/") <> "" Then
    Log "Porta 3210 ocupada por outro programa."
    MsgBox "A porta 3210 ja esta sendo usada por outro programa, entao o Moaric nao abriu." & vbCrLf & vbCrLf & _
      "Feche esse outro programa e clique no atalho Moaric de novo." & vbCrLf & _
      "Detalhes em abertura.log, na pasta do app.", vbExclamation, "Moaric"
    WScript.Quit 1
  End If
  Log "Subindo o servidor escondido."
  shell.CurrentDirectory = appDir
  On Error Resume Next
  shell.Run "cmd /c node server.mjs >> servidor.log 2>&1", 0, False
  If Err.Number <> 0 Then
    Log "Falha ao chamar o Node: " & Err.Description
    MsgBox "Nao consegui iniciar o Moaric. O Node parece nao estar acessivel." & vbCrLf & _
      "Detalhes em abertura.log, na pasta do app.", vbExclamation, "Moaric"
    WScript.Quit 1
  End If
  On Error GoTo 0
  For i = 1 To 40
    WScript.Sleep 500
    If AgenteAberto() Then Exit For
  Next
  If Not AgenteAberto() Then
    Log "Servidor nao respondeu a tempo."
    MsgBox "O Moaric nao respondeu a tempo." & vbCrLf & vbCrLf & _
      "Olhe os arquivos abertura.log e servidor.log na pasta do app " & _
      "e mande um print para a Luna.", vbExclamation, "Moaric"
    WScript.Quit 1
  End If
  Log "Servidor no ar."
End If

ollamaOk = AcordarOllama()
AbrirJanela()

If Not ollamaOk Then
  MsgBox "O Moaric abriu, mas o cerebro (Ollama) nao acordou sozinho." & vbCrLf & vbCrLf & _
    "Abra o Ollama pelo menu Iniciar do Windows e espere alguns segundos: " & _
    "o status no topo do Moaric muda sozinho." & vbCrLf & _
    "A aba Criar continua dependendo do ComfyUI aberto.", vbInformation, "Moaric"
End If
Log "Abertura concluida."
