@echo off
echo Setting up Whisper AI Development Environment...
echo.

echo Installing Backend Dependencies...
cd backend
pip install -r requirements.txt
cd ..

echo.
echo Installing Frontend Dependencies...
cd frontend
npm install
cd ..

echo.
echo Setup Complete!
echo.
echo To start the development environment, run: start-dev.bat
echo Or start individual servers:
echo   - Backend only: start-backend.bat
echo   - Frontend only: start-frontend.bat
echo.
pause 