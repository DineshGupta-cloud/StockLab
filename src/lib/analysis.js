import { ema, rsi, atr } from './indicators.js';

export function supportResistance(candles, lookback = 120) {
  const data = candles.slice(-lookback);
  if (data.length < 5) return { supports: [], resistances: [], atr: 0 };
  const atrValue = atr(data).at(-1)?.value || data.at(-1).close * 0.01;
  const tolerance = Math.max(atrValue * 0.2, data.at(-1).close * 0.001);
  const highs = [], lows = [];
  for (let i = 2; i < data.length - 2; i++) {
    const left = data.slice(i - 2, i), right = data.slice(i + 1, i + 3), c = data[i];
    if (left.every(x => c.high >= x.high) && right.every(x => c.high >= x.high)) highs.push(c.high);
    if (left.every(x => c.low <= x.low) && right.every(x => c.low <= x.low)) lows.push(c.low);
  }
  const merge = (values) => values.sort((a,b)=>a-b).reduce((groups, price) => {
    const found = groups.find(g => Math.abs(g.price-price) <= tolerance);
    if (found) { found.price = (found.price * found.touches + price) / ++found.touches; }
    else groups.push({ price, touches: 1 });
    return groups;
  }, []);
  const close = data.at(-1).close;
  return {
    supports: merge(lows.filter(x => x < close)).sort((a,b)=>b.price-a.price),
    resistances: merge(highs.filter(x => x > close)).sort((a,b)=>a.price-b.price),
    atr: atrValue,
  };
}

export function analyzeStock(candles) {
  const last = candles.at(-1);
  const fast = ema(candles, 9).at(-1)?.value;
  const slow = ema(candles, 21).at(-1)?.value;
  const rsiValue = rsi(candles, 14).at(-1)?.value ?? null;
  const levels = supportResistance(candles);
  const bullish = Number.isFinite(fast) && Number.isFinite(slow) && fast > slow && last.close > slow;
  const bearish = Number.isFinite(fast) && Number.isFinite(slow) && fast < slow && last.close < slow;
  const nearSupport = levels.supports[0] && last.close - levels.supports[0].price <= levels.atr * 0.6;
  const nearResistance = levels.resistances[0] && levels.resistances[0].price - last.close <= levels.atr * 0.6;
  const direction = bullish ? 'Bullish' : bearish ? 'Bearish' : 'Sideways';
  const signal = bullish && rsiValue < 70 && !nearResistance ? 'BUY SETUP'
    : bearish && rsiValue > 30 && !nearSupport ? 'SELL / AVOID'
    : 'WAIT';
  const score = Math.max(0, Math.min(100, Math.round(
    (bullish ? 35 : bearish ? 10 : 20) +
    (rsiValue !== null ? (rsiValue >= 45 && rsiValue <= 65 ? 25 : rsiValue < 35 ? 15 : 5) : 0) +
    (nearSupport ? 20 : 0) + (nearResistance ? -10 : 10)
  )));
  return { price: last.close, change: last.open ? (last.close / last.open - 1) * 100 : 0, fast, slow, rsi: rsiValue, atr: levels.atr, levels, direction, signal, score };
}

export function makeTradePlan(candles, direction = 'Long') {
  const a = analyzeStock(candles), entry = a.price, risk = Math.max(a.atr * 1.5, entry * 0.005);
  const isLong = direction === 'Long';
  const structure = isLong ? a.levels.supports[0]?.price : a.levels.resistances[0]?.price;
  const stop = isLong ? Math.min(entry - risk, structure || entry - risk) : Math.max(entry + risk, structure || entry + risk);
  const distance = Math.abs(entry - stop);
  return { entry, stop, target1: entry + (isLong ? 1 : -1) * distance, target2: entry + (isLong ? 2 : -2) * distance, riskPerShare: distance };
}