@echo off
echo Starting Whisper AI Development Environment...
echo.
echo Starting Backend Server...
start "Whisper Backend" cmd /k "cd backend && python app.py"
echo.
echo Starting Frontend Server...
start "Whisper Frontend" cmd /k "cd frontend && npm run dev"
echo.
echo Both servers are starting...
echo Backend: http://localhost:5000
echo Frontend: http://localhost:3000
echo.
pause 