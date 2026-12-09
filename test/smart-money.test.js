import test from 'node:test';
import assert from 'node:assert/strict';
import { getSmartMoneyContext, backtestSmartMoney } from '../src/lib/smart-money.js';
const candles=Array.from({length:100},(_,i)=>{const close=150+i*.2+Math.sin(i/4)*2;return{time:1700000000+i*86400,open:close-.3,high:close+1,low:close-1,close,volume:10000};});
test('smart-money context safely handles empty and populated candle series',()=>{assert.equal(getSmartMoneyContext([]).longSignal,false);const x=getSmartMoneyContext(candles);assert.equal(typeof x.shortSignal,'boolean');});
test('backtest statistics remain bounded',()=>{const x=backtestSmartMoney(candles);assert.ok(x.winRate>=0&&x.winRate<=100);assert.equal(x.trades,x.wins+x.losses);});