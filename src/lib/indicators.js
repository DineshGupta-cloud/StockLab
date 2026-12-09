export function ema(candles, period = 9) {
  if (!Array.isArray(candles) || candles.length < period) return [];
  const alpha = 2 / (period + 1);
  let value = candles.slice(0, period).reduce((sum, c) => sum + c.close, 0) / period;
  const result = [{ time: candles[period - 1].time, value }];
  for (let i = period; i < candles.length; i++) {
    value += alpha * (candles[i].close - value);
    result.push({ time: candles[i].time, value });
  }
  return result;
}

export function rsi(candles, period = 14) {
  if (!Array.isArray(candles) || candles.length <= period) return [];
  let gain = 0, loss = 0;
  for (let i = 1; i <= period; i++) {
    const change = candles[i].close - candles[i - 1].close;
    gain += Math.max(change, 0); loss += Math.max(-change, 0);
  }
  let avgGain = gain / period, avgLoss = loss / period;
  const out = [{ time: candles[period].time, value: avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss) }];
  for (let i = period + 1; i < candles.length; i++) {
    const change = candles[i].close - candles[i - 1].close;
    avgGain = (avgGain * (period - 1) + Math.max(change, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-change, 0)) / period;
    out.push({ time: candles[i].time, value: avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss) });
  }
  return out;
}

export function atr(candles, period = 14) {
  if (!Array.isArray(candles) || candles.length <= period) return [];
  const tr = [];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i], prev = candles[i - 1].close;
    tr.push({ time: c.time, value: Math.max(c.high - c.low, Math.abs(c.high - prev), Math.abs(c.low - prev)) });
  }
  if (tr.length < period) return [];
  let avg = tr.slice(0, period).reduce((s, x) => s + x.value, 0) / period;
  const out = [{ time: tr[period - 1].time, value: avg }];
  for (let i = period; i < tr.length; i++) {
    avg = (avg * (period - 1) + tr[i].value) / period;
    out.push({ time: tr[i].time, value: avg });
  }
  return out;
}

export function vwap(candles, timeZone = 'Asia/Kolkata') {
  const out = []; let day = '', pv = 0, volume = 0;
  for (const candle of candles) {
    const key = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(candle.time * 1000));
    if (key !== day) { day = key; pv = 0; volume = 0; }
    if (!(candle.volume > 0)) continue;
    pv += ((candle.high + candle.low + candle.close) / 3) * candle.volume;
    volume += candle.volume;
    out.push({ time: candle.time, value: pv / volume });
  }
  return out;
}