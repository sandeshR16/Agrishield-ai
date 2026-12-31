@echo off
cd /d "%~dp0"
echo Starting CropGuard AI backend on http://127.0.0.1:8000 ...
echo Interactive API docs: http://127.0.0.1:8000/docs
.\venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
pause
