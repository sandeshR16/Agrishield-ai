@echo off
cd /d "%~dp0"
echo Launching AgriShield / CropGuard AI locally...
start "CropGuard AI Backend (WSL2 :8000)" wsl -d Ubuntu -- bash -lc "cd '/mnt/c/Users/sande/OneDrive/Desktop/SOCIETAL PROJECT/backend' && ~/.venvs/cropguard/bin/python -m uvicorn main:app --host 0.0.0.0 --port 8000"
start "AgriShield Frontend (:5173)" cmd /k "cd /d ""%~dp0frontend"" && npm run dev -- --port 5173 --strictPort"
echo.
echo Backend:  http://127.0.0.1:8000
echo API Docs: http://127.0.0.1:8000/docs
echo Frontend: http://localhost:5173
