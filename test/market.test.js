import test from 'node:test';
import assert from 'node:assert/strict';
import { toYahooSymbol, fromYahooSearch, parseChartPayload } from '../src/lib/market.js';

test('NSE and BSE symbols resolve to Yahoo exchange suffixes',()=>{
  assert.equal(toYahooSymbol('RELIANCE','NSE'),'RELIANCE.NS');
  assert.equal(toYahooSymbol('500180','BSE'),'500180.BO');
  assert.equal(toYahooSymbol('TCS.NS','NSE'),'TCS.NS');
  assert.throws(()=>toYahooSymbol('AAPL','NASDAQ'));
});
test('search results outside Indian exchanges are rejected',()=>{
  assert.equal(fromYahooSearch({symbol:'AAPL',exchange:'NMS'}),null);
  assert.equal(fromYahooSearch({symbol:'TCS.NS',exchange:'NSI'}).exchange,'NSE');
  assert.equal(fromYahooSearch({symbol:'500180.BO',exchange:'BSE'}).exchange,'BSE');
});
test('Yahoo chart response is normalized into OHLCV candles',()=>{
  const parsed=parseChartPayload({chart:{result:[{meta:{currency:'INR'},timestamp:[10],indicators:{quote:[{open:[100],high:[110],low:[90],close:[105],volume:[500]}]}}]}});
  assert.deepEqual(parsed.candles,[{time:10,open:100,high:110,low:90,close:105,volume:500}]);
});