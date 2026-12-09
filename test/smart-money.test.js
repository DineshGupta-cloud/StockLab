import test from 'node:test';
import assert from 'node:assert/strict';
import { getSmartMoneyContext, backtestSmartMoney } from '../src/lib/smart-money.js';
const candles=Array.from({length:100},(_,i)=>{const close=150+i*.2+Math.sin(i/4)*2;return{time:1700000000+i*86400,open:close-.3,high:close+1,low:close-1,close,volume:10000};});
test('smart money context is safe on short and normal candle series',()=>{
  assert.equal(getSmartMoneyContext([]).longSignal,false);
  const context=getSmartMoneyContext(candles);
  assert.equal(typeof context.shortSignal,'boolean');
  assert.equal(typeof context.longSignal,'boolean');
});
test('backtest returns bounded statistics',()=>{
  const result=backtestSmartMoney(candles);
  assert.ok(result.winRate>=0&&result.winRate<=100);
  assert.equal(result.trades,result.wins+result.losses);
});