#!/usr/bin/env bash
set -euo pipefail

PORT=3001
HOST=127.0.0.1

PID="$(lsof -tiTCP:${PORT} -sTCP:LISTEN 2>/dev/null || true)"
if [[ -n "${PID}" ]]; then
  echo "Stopping process on port ${PORT}: ${PID}"
  kill -9 ${PID} || true
fi

echo "Cleaning Next cache..."
rm -rf .next

echo "Starting dev server on http://${HOST}:${PORT}"
exec npx next dev -H "${HOST}" -p "${PORT}"
