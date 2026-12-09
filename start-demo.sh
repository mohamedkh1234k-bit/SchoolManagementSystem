#!/bin/bash
# School Management System - one-click demo (Mac / Linux)
# Starts the demo API (Node.js, no install needed) and serves the app.
cd "$(dirname "$0")/demo-api" && node server.js &
API_PID=$!
sleep 2
cd "$(dirname "$0")/frontend" && python3 -m http.server 8000 &
WEB_PID=$!
sleep 1
echo "School Management System is running:"
echo "  App: http://localhost:8000"
echo "  API: http://localhost:5000/api"
echo "Click any demo account on the login screen to sign in."
echo "Press Ctrl+C to stop."
if command -v xdg-open >/dev/null; then xdg-open http://localhost:8000 &
elif command -v open >/dev/null; then open http://localhost:8000 & fi
wait $API_PID $WEB_PID
