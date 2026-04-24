# GAMBIT — AI Trading Intelligence Platform

> *"A calculated move. Always two steps ahead."*

GAMBIT is a full-stack, production-grade AI trading intelligence platform — Bloomberg Terminal reimagined for 2045. Real-time global market data, Claude-powered AI analysis, live news sentiment, 3D globe visualizations, and a dark luxury UI.

---

## ⚠️ DISCLAIMER

**GAMBIT is an educational tool only. Nothing on this platform constitutes financial advice. Trading involves significant risk of loss. Never invest more than you can afford to lose. Past performance does not guarantee future results.**

---

## Architecture

```
GAMBIT/
├── gambit-api/          # Python FastAPI backend
│   ├── main.py          # App entry, CORS, WebSocket price streaming
│   ├── routers/         # API route handlers
│   │   ├── market.py    # Global market data
│   │   ├── asset.py     # Single asset deep dive
│   │   ├── news.py      # Financial news aggregation
│   │   ├── analysis.py  # AI analysis (Claude)
│   │   ├── search.py    # Universal asset search
│   │   └── watchlist.py # Watchlist price refresh
│   ├── services/        # Business logic
│   │   ├── crypto_service.py      # CoinGecko integration
│   │   ├── stock_service.py       # yfinance integration
│   │   ├── news_service.py        # NewsAPI + CryptoPanic
│   │   ├── ai_service.py          # Anthropic Claude analysis
│   │   ├── indicators_service.py  # RSI, MACD, Bollinger Bands
│   │   └── cache_service.py       # Redis caching layer
│   └── models/          # Pydantic data models
│
└── gambit-ui/           # React + TypeScript frontend
    └── src/
        ├── pages/       # Home, Dashboard, Asset, News, Screener
        ├── components/
        │   ├── three/   # 3D: HeroScene, GlobeMarket, PriceParticles
        │   ├── charts/  # PriceChart, Sparkline, Gauge, Heatmap
        │   └── ui/      # Navbar, Ticker, Cards, AI Panel, Search
        ├── hooks/       # Data fetching, WebSocket, watchlist
        └── store/       # Zustand global state
```

---

## Quick Start

```bash
# 1. Run setup (installs all deps, creates .env, starts Redis)
bash setup.sh

# 2. Add your API keys to gambit-api/.env
# (minimum: ANTHROPIC_API_KEY)

# 3. Start backend
cd gambit-api
source venv/bin/activate   # Windows: venv\Scripts\activate
uvicorn main:app --reload --port 8000

# 4. Start frontend (new terminal)
cd gambit-ui
npm run dev

# Open http://localhost:5173
```

---

## API Keys

| Key | Required | Source | Free Tier |
|-----|----------|--------|-----------|
| `ANTHROPIC_API_KEY` | ✅ Required | [platform.anthropic.com](https://platform.anthropic.com) | Paid |
| `NEWS_API_KEY` | Optional | [newsapi.org](https://newsapi.org) | 100 req/day |
| `CRYPTO_PANIC_KEY` | Optional | [cryptopanic.com/api](https://cryptopanic.com/api) | 100 req/day |
| `ALPHA_VANTAGE_KEY` | Optional | [alphavantage.co](https://www.alphavantage.co) | 25 req/day |

**No key needed for:** CoinGecko (crypto), Yahoo Finance via yfinance (stocks), Binance WebSocket (live prices), Alternative.me Fear & Greed.

---

## Data Sources

- **Crypto:** CoinGecko API — 10,000+ coins, real-time prices, market data
- **Stocks:** Yahoo Finance (yfinance) — NYSE, NASDAQ, LSE, NSE, and more
- **Live Prices:** Binance WebSocket — real-time streaming for top crypto
- **News:** NewsAPI + CryptoPanic — Reuters, Bloomberg, CoinDesk, etc.
- **Fear & Greed:** Alternative.me — crypto sentiment index
- **AI Analysis:** Anthropic Claude (claude-sonnet-4-20250514)

---

## Features

- 🌐 **3D Globe** — Rotating wireframe globe with financial center nodes
- 📊 **Live Charts** — TradingView Lightweight Charts with OHLCV data
- 🤖 **AI Analysis** — Claude-powered market briefings and asset deep dives
- 🗞️ **News Hub** — Aggregated news with AI sentiment scoring
- 🔥 **Heatmap** — Treemap heatmap of top 100 assets by market cap
- ⚡ **Live Ticker** — Real-time price feed via Binance WebSocket
- 🔍 **Universal Search** — Cmd+K to search 50,000+ stocks and 10,000+ crypto
- 📌 **Watchlist** — Persistent watchlist with live price updates
- 🎛️ **Screener** — Filter and sort thousands of assets

---

## Tech Stack

**Backend:** Python 3.11, FastAPI, Redis, Anthropic SDK, yfinance, NumPy  
**Frontend:** React 18, TypeScript, Tailwind CSS, Framer Motion, Three.js, TradingView Charts  
**Data:** CoinGecko, Yahoo Finance, Binance WebSocket, NewsAPI, CryptoPanic

---

*GAMBIT — Because the best move is always calculated.*
