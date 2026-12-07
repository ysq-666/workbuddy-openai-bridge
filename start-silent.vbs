' start-silent.vbs — Windows silent background launcher (optional example)
' Edit BRIDGE_CMD to match how you installed the tool.
Set ws = CreateObject("WScript.Shell")
Set env = ws.Environment("PROCESS")
env("WB_REGIONS") = "cn,global"

' npx form (no install):
BRIDGE_CMD = "npx -y workbuddy-openai-bridge ui"

' global-install form (uncomment and edit if preferred):
' BRIDGE_CMD = "workbuddy-openai-bridge ui"

ws.Run BRIDGE_CMD, 0, False
