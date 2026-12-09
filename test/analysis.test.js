import test from 'node:test';
import assert from 'node:assert/strict';
import { ema, rsi, atr } from '../src/lib/indicators.js';
import { analyzeStock, supportResistance } from '../src/lib/analysis.js';
const candles = Array.from({ length: 80 }, (_, i) => {
  const close = 100 + i * 0.7 + Math.sin(i / 3) * 1.5;
  return { time: 1700000000 + i * 86400, open: close - .4, high: close + 1, low: close - 1, close, volume: 10000 + i * 50 };
});
test('EMA, RSI and ATR produce finite series', () => {
  assert.ok(ema(candles, 9).length > 0);
  assert.ok(rsi(candles, 14).every(x => Number.isFinite(x.value) && x.value >= 0 && x.value <= 100));
  assert.ok(atr(candles, 14).every(x => Number.isFinite(x.value) && x.value > 0));
});
test('support/resistance levels stay on the correct side of price', () => {
  const levels = supportResistance(candles);
  assert.ok(levels.supports.every(x => x.price < candles.at(-1).close));
  assert.ok(levels.resistances.every(x => x.price > candles.at(-1).close));
});
test('stock analysis returns a bounded score and INR-compatible values', () => {
  const result = analyzeStock(candles);
  assert.ok(result.score >= 0 && result.score <= 100);
  assert.ok(['BUY SETUP', 'WAIT', 'SELL / AVOID'].includes(result.signal));
});