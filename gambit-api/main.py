import asyncio
import json
import logging
import os
from contextlib import asynccontextmanager
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

from routers import analysis, asset, market, news, search, watchlist
from services.cache_service import cache_service
from services.crypto_service import crypto_service
from services.news_service import news_service
from services.stock_service import stock_service

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)


class ConnectionManager:
    def __init__(self):
        self.active: list[WebSocket] = []

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active.append(ws)
        logger.info(f"WS connect. Total: {len(self.active)}")

    def disconnect(self, ws: WebSocket):
        if ws in self.active:
            self.active.remove(ws)
        logger.info(f"WS disconnect. Total: {len(self.active)}")

    async def broadcast(self, data: dict):
        if not self.active:
            return
        message = json.dumps(data)
        dead = []
        for ws in self.active:
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


manager = ConnectionManager()
_price_task: Optional[asyncio.Task] = None


async def _stream_prices():
    """Stream live crypto prices from Binance WebSocket and broadcast to clients."""
    streams = "btcusdt@ticker/ethusdt@ticker/solusdt@ticker/bnbusdt@ticker/xrpusdt@ticker/adausdt@ticker/dogeusdt@ticker/avaxusdt@ticker/dotusdt@ticker/maticusdt@ticker"
    url = f"wss://stream.binance.com:9443/stream?streams={streams}"

    while True:
        try:
            import websockets
            async with websockets.connect(url, ping_interval=20, ping_timeout=20) as ws:
                logger.info("Binance WS connected")
                while True:
                    raw = await ws.recv()
                    data = json.loads(raw)
                    ticker = data.get("data", {})
                    symbol = ticker.get("s", "").replace("USDT", "")
                    if not symbol:
                        continue
                    price_data = {
                        "type": "price_update",
                        "symbol": symbol,
                        "price": float(ticker.get("c", 0)),
                        "change_24h": float(ticker.get("P", 0)),
                        "volume": float(ticker.get("v", 0)),
                        "high_24h": float(ticker.get("h", 0)),
                        "low_24h": float(ticker.get("l", 0)),
                    }
                    if manager.active:
                        await manager.broadcast(price_data)
        except Exception as e:
            logger.warning(f"Binance WS error: {e}. Reconnecting in 5s...")
            await asyncio.sleep(5)


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _price_task
    await cache_service.connect()
    logger.info("GAMBIT API starting up")
    _price_task = asyncio.create_task(_stream_prices())
    yield
    if _price_task:
        _price_task.cancel()
    await cache_service.disconnect()
    await crypto_service.close()
    await news_service.close()
    await stock_service.close()
    logger.info("GAMBIT API shutdown complete")


app = FastAPI(
    title="GAMBIT Trading Intelligence API",
    description="AI-powered global trading intelligence platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        os.getenv("FRONTEND_URL", "http://localhost:5173"),
        "http://localhost:3000",
        "http://localhost:5174",
        # Allow all Vercel preview/prod deployments
        "https://gambit-lemon.vercel.app",
        "https://gambit.vercel.app",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(market.router)
app.include_router(asset.router)
app.include_router(news.router)
app.include_router(analysis.router)
app.include_router(search.router)
app.include_router(watchlist.router)


@app.websocket("/ws/prices")
async def websocket_prices(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Keep connection alive, client can send subscribe messages
            data = await asyncio.wait_for(websocket.receive_text(), timeout=30)
            try:
                msg = json.loads(data)
                if msg.get("type") == "ping":
                    await websocket.send_text(json.dumps({"type": "pong"}))
            except Exception:
                pass
    except (WebSocketDisconnect, asyncio.TimeoutError):
        pass
    except Exception as e:
        logger.warning(f"WS error: {e}")
    finally:
        manager.disconnect(websocket)


@app.get("/")
async def root():
    return {
        "name": "GAMBIT Trading Intelligence API",
        "version": "1.0.0",
        "status": "operational",
        "tagline": "A calculated move. Always two steps ahead.",
    }


@app.get("/health")
async def health():
    return {"status": "healthy", "websocket_connections": len(manager.active)}
