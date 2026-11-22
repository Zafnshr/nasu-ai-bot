@echo off
cd /d "%~dp0"
echo Starting NASU Instinct WhatsApp Jarvis...
start "" http://localhost:3847
npx tsx src/index.ts
pause
