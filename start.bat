@echo off
cd /d "%~dp0"
echo Starting Brand Launch Fullscreen Web App on http://localhost:8080 ...
start "" http://localhost:8080
node server.js
