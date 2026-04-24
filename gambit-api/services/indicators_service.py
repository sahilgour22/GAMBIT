import logging
from typing import Optional

import numpy as np

from models.asset import BBResult, MACDResult, TechnicalSignal

logger = logging.getLogger(__name__)


def calculate_rsi(prices: list[float], period: int = 14) -> float:
    if len(prices) < period + 1:
        return 50.0
    try:
        arr = np.array(prices, dtype=float)
        deltas = np.diff(arr)
        gains = np.where(deltas > 0, deltas, 0.0)
        losses = np.where(deltas < 0, -deltas, 0.0)
        avg_gain = np.mean(gains[:period])
        avg_loss = np.mean(losses[:period])
        for i in range(period, len(deltas)):
            avg_gain = (avg_gain * (period - 1) + gains[i]) / period
            avg_loss = (avg_loss * (period - 1) + losses[i]) / period
        if avg_loss == 0:
            return 100.0
        rs = avg_gain / avg_loss
        return float(100 - (100 / (1 + rs)))
    except Exception as e:
        logger.warning(f"RSI calculation error: {e}")
        return 50.0


def calculate_ema(prices: list[float], period: int) -> list[float]:
    if len(prices) < period:
        return prices
    try:
        arr = np.array(prices, dtype=float)
        k = 2.0 / (period + 1)
        ema = [float(np.mean(arr[:period]))]
        for price in arr[period:]:
            ema.append(price * k + ema[-1] * (1 - k))
        # Pad front with None markers (represented as first ema value)
        padding = [ema[0]] * (period - 1)
        return padding + ema
    except Exception as e:
        logger.warning(f"EMA calculation error: {e}")
        return prices


def calculate_macd(prices: list[float]) -> MACDResult:
    try:
        ema12 = calculate_ema(prices, 12)
        ema26 = calculate_ema(prices, 26)
        min_len = min(len(ema12), len(ema26))
        macd_line = [ema12[i] - ema26[i] for i in range(min_len)]
        if len(macd_line) < 9:
            return MACDResult(macd=0.0, signal=0.0, histogram=0.0)
        signal_line = calculate_ema(macd_line, 9)
        macd_val = macd_line[-1]
        signal_val = signal_line[-1]
        histogram = macd_val - signal_val
        return MACDResult(macd=round(macd_val, 4), signal=round(signal_val, 4), histogram=round(histogram, 4))
    except Exception as e:
        logger.warning(f"MACD calculation error: {e}")
        return MACDResult(macd=0.0, signal=0.0, histogram=0.0)


def calculate_bollinger_bands(prices: list[float], period: int = 20, std_dev: float = 2.0) -> BBResult:
    if len(prices) < period:
        p = prices[-1] if prices else 0.0
        return BBResult(upper=p * 1.05, middle=p, lower=p * 0.95, bandwidth=0.1, percent_b=0.5)
    try:
        arr = np.array(prices[-period:], dtype=float)
        middle = float(np.mean(arr))
        std = float(np.std(arr))
        upper = middle + std_dev * std
        lower = middle - std_dev * std
        bandwidth = (upper - lower) / middle if middle != 0 else 0.0
        current = prices[-1]
        percent_b = (current - lower) / (upper - lower) if upper != lower else 0.5
        return BBResult(
            upper=round(upper, 4),
            middle=round(middle, 4),
            lower=round(lower, 4),
            bandwidth=round(bandwidth, 4),
            percent_b=round(percent_b, 4),
        )
    except Exception as e:
        logger.warning(f"BB calculation error: {e}")
        p = prices[-1] if prices else 0.0
        return BBResult(upper=p * 1.05, middle=p, lower=p * 0.95, bandwidth=0.1, percent_b=0.5)


def generate_signal(prices: list[float]) -> TechnicalSignal:
    if not prices or len(prices) < 26:
        p = prices[-1] if prices else 0.0
        return TechnicalSignal(
            rsi=50.0,
            macd=MACDResult(macd=0.0, signal=0.0, histogram=0.0),
            bollinger_bands=BBResult(upper=p * 1.05, middle=p, lower=p * 0.95, bandwidth=0.1, percent_b=0.5),
            ema_20=p,
            ema_50=p,
            ema_200=None,
            signal="NEUTRAL",
            signal_strength=50,
            summary="Insufficient data for analysis.",
        )

    rsi = calculate_rsi(prices)
    macd = calculate_macd(prices)
    bb = calculate_bollinger_bands(prices)
    ema20_arr = calculate_ema(prices, 20)
    ema50_arr = calculate_ema(prices, 50)
    ema200_arr = calculate_ema(prices, 200) if len(prices) >= 200 else None

    ema20 = ema20_arr[-1] if ema20_arr else prices[-1]
    ema50 = ema50_arr[-1] if ema50_arr else prices[-1]
    ema200 = ema200_arr[-1] if ema200_arr else None

    current = prices[-1]
    bullish_signals = 0
    bearish_signals = 0
    total = 0

    # RSI
    total += 1
    if rsi < 30:
        bullish_signals += 1
    elif rsi > 70:
        bearish_signals += 1

    # MACD
    total += 1
    if macd.histogram > 0:
        bullish_signals += 1
    elif macd.histogram < 0:
        bearish_signals += 1

    # Price vs EMA20
    total += 1
    if current > ema20:
        bullish_signals += 1
    else:
        bearish_signals += 1

    # Price vs EMA50
    total += 1
    if current > ema50:
        bullish_signals += 1
    else:
        bearish_signals += 1

    # Bollinger %B
    total += 1
    if bb.percent_b < 0.2:
        bullish_signals += 1
    elif bb.percent_b > 0.8:
        bearish_signals += 1

    ratio = bullish_signals / max(total, 1)
    if ratio >= 0.7:
        signal = "STRONG_BUY"
        strength = int(60 + ratio * 40)
    elif ratio >= 0.5:
        signal = "BUY"
        strength = int(50 + ratio * 30)
    elif ratio <= 0.3:
        signal = "STRONG_SELL"
        strength = int((1 - ratio) * 40)
    elif ratio < 0.5:
        signal = "SELL"
        strength = int((1 - ratio) * 50)
    else:
        signal = "NEUTRAL"
        strength = 50

    summary_parts = []
    if rsi < 30:
        summary_parts.append(f"RSI oversold at {rsi:.0f}")
    elif rsi > 70:
        summary_parts.append(f"RSI overbought at {rsi:.0f}")
    else:
        summary_parts.append(f"RSI neutral at {rsi:.0f}")

    if macd.histogram > 0:
        summary_parts.append("MACD bullish crossover")
    else:
        summary_parts.append("MACD bearish momentum")

    if current > ema50:
        summary_parts.append("price above 50 EMA (bullish trend)")
    else:
        summary_parts.append("price below 50 EMA (bearish trend)")

    return TechnicalSignal(
        rsi=round(rsi, 2),
        macd=macd,
        bollinger_bands=bb,
        ema_20=round(ema20, 4),
        ema_50=round(ema50, 4),
        ema_200=round(ema200, 4) if ema200 else None,
        signal=signal,
        signal_strength=strength,
        summary=". ".join(summary_parts) + ".",
    )
