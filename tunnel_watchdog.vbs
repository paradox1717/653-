Option Explicit
' Keep the Cloudflare quick tunnel alive. Restart it if it exits.
Dim sh, fso, base, bat
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
base = fso.GetParentFolderName(WScript.ScriptFullName)
bat = base & "\run_tunnel.bat"
sh.CurrentDirectory = base

Do
  sh.Run "cmd /c """ & bat & """", 0, True
  WScript.Sleep 5000
Loop
