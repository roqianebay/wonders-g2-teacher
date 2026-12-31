@echo off
cd /d "%~dp0"
echo Wonders G2 Teacher Hub: http://127.0.0.1:8765/
start http://127.0.0.1:8765/
python -m http.server 8765