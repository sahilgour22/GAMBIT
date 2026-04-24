#!/bin/bash
set -e

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║      GAMBIT — Setup & Installation       ║"
echo "║   A calculated move. Always two steps    ║"
echo "║              ahead.                      ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# Check dependencies
command -v python3 >/dev/null 2>&1 || { echo "❌ Python 3.11+ required. Install from python.org"; exit 1; }
command -v node >/dev/null 2>&1 || { echo "❌ Node.js 18+ required. Install from nodejs.org"; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "❌ npm required."; exit 1; }

# Backend setup
echo "📦 Installing backend dependencies..."
cd gambit-api

if [ ! -f ".env" ]; then
  cp .env.example .env
  echo ""
  echo "⚠️  Created gambit-api/.env from template."
  echo "   Please add your API keys:"
  echo "   - ANTHROPIC_API_KEY  (required)  → platform.anthropic.com"
  echo "   - NEWS_API_KEY       (optional)  → newsapi.org"
  echo "   - CRYPTO_PANIC_KEY   (optional)  → cryptopanic.com/api"
  echo ""
fi

python3 -m venv venv 2>/dev/null || true
source venv/bin/activate 2>/dev/null || source venv/Scripts/activate 2>/dev/null || true
pip install -r requirements.txt --quiet

cd ..

# Frontend setup
echo "📦 Installing frontend dependencies..."
cd gambit-ui
npm install --silent
cd ..

# Redis check
echo ""
echo "🔴 Redis check..."
if command -v docker >/dev/null 2>&1; then
  if ! docker ps | grep -q gambit-redis; then
    echo "   Starting Redis via Docker..."
    docker run -d --name gambit-redis -p 6379:6379 redis:alpine 2>/dev/null || echo "   Redis container may already exist, skipping."
  else
    echo "   ✅ Redis already running"
  fi
else
  echo "   ⚠️  Docker not found. Install Docker or run Redis manually:"
  echo "      docker run -d -p 6379:6379 redis:alpine"
  echo "   App will run without caching if Redis is unavailable."
fi

echo ""
echo "✅ Setup complete!"
echo ""
echo "To start GAMBIT:"
echo ""
echo "  Terminal 1 (backend):"
echo "    cd gambit-api && source venv/bin/activate && uvicorn main:app --reload --port 8000"
echo ""
echo "  Terminal 2 (frontend):"
echo "    cd gambit-ui && npm run dev"
echo ""
echo "  Then open: http://localhost:5173"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "⚠️  DISCLAIMER: GAMBIT is for educational"
echo "    purposes only. Not financial advice."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
