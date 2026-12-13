Option Explicit
' 653 site watchdog: check every 6 seconds and restart the server if offline.
Dim sh, fso, base, runBat, logFile, logStream, http, alive, nowText
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
base = fso.GetParentFolderName(WScript.ScriptFullName)
runBat = base & "\run_server.bat"
logFile = base & "\watchdog.log"
sh.CurrentDirectory = base
Set logStream = fso.OpenTextFile(logFile, 8, True)
logStream.WriteLine Now & " watchdog started"

Do
  alive = False
  nowText = Now
  On Error Resume Next
  Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  If Err.Number <> 0 Then
    logStream.WriteLine nowText & " http create error: " & Err.Description
    Err.Clear
  End If
  http.setTimeouts 1500, 1500, 1500, 1500
  http.Open "GET", "http://127.0.0.1:6530/healthz", False
  http.Send
  If Err.Number = 0 Then
    If http.Status = 200 Then alive = True
  Else
    logStream.WriteLine nowText & " health check error: " & Err.Description
  End If
  Err.Clear
  On Error GoTo 0

  If Not alive Then
    logStream.WriteLine nowText & " offline, starting server"
    On Error Resume Next
    sh.Run "cmd /c """ & runBat & """", 0, False
    If Err.Number <> 0 Then
      logStream.WriteLine nowText & " start error: " & Err.Description
      Err.Clear
    End If
    On Error GoTo 0
    WScript.Sleep 4000
  End If
  WScript.Sleep 6000
Loop
