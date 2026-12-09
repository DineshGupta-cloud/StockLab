export const INDIA_STOCKS = [
  ['RELIANCE','Reliance Industries','NSE'],['TCS','Tata Consultancy Services','NSE'],
  ['HDFCBANK','HDFC Bank','NSE'],['ICICIBANK','ICICI Bank','NSE'],['INFY','Infosys','NSE'],
  ['SBIN','State Bank of India','NSE'],['BHARTIARTL','Bharti Airtel','NSE'],['ITC','ITC Limited','NSE'],
  ['LT','Larsen & Toubro','NSE'],['AXISBANK','Axis Bank','NSE'],['KOTAKBANK','Kotak Mahindra Bank','NSE'],
  ['BAJFINANCE','Bajaj Finance','NSE'],['MARUTI','Maruti Suzuki','NSE'],['SUNPHARMA','Sun Pharma','NSE'],
  ['TATAMOTORS','Tata Motors','NSE'],['WIPRO','Wipro','NSE'],['HCLTECH','HCL Technologies','NSE'],
  ['NTPC','NTPC','NSE'],['POWERGRID','Power Grid Corporation','NSE'],['TATASTEEL','Tata Steel','NSE'],
];

export function toYahooSymbol(symbol, exchange = 'NSE') {
  const clean = String(symbol || '').trim().toUpperCase();
  if (!clean) throw new Error('Enter a stock symbol.');
  if (/\.(NS|BO)$/.test(clean)) return clean;
  if (exchange === 'BSE') return clean + '.BO';
  if (exchange === 'NSE') return clean + '.NS';
  throw new Error('Only NSE and BSE stocks are supported.');
}

export function fromYahooSearch(item) {
  const symbol = String(item?.symbol || '').toUpperCase();
  const exchange = String(item?.exchange || item?.exchDisp || '').toUpperCase();
  if (symbol.endsWith('.NS') || exchange === 'NSI' || exchange.includes('NSE')) {
    return { symbol: symbol.replace(/\.NS$/, ''), yahooSymbol: symbol.endsWith('.NS') ? symbol : symbol + '.NS', exchange: 'NSE', name: item.shortname || item.longname || symbol };
  }
  if (symbol.endsWith('.BO') || exchange === 'BSE') {
    return { symbol: symbol.replace(/\.BO$/, ''), yahooSymbol: symbol.endsWith('.BO') ? symbol : symbol + '.BO', exchange: 'BSE', name: item.shortname || item.longname || symbol };
  }
  return null;
}

export const TIMEFRAMES = {
  '1m': { interval: '1m', range: '1d', label: '1m' },
  '5m': { interval: '5m', range: '5d', label: '5m' },
  '15m': { interval: '15m', range: '1mo', label: '15m' },
  '30m': { interval: '30m', range: '1mo', label: '30m' },
  '1h': { interval: '60m', range: '3mo', label: '1H' },
  '1D': { interval: '1d', range: '1y', label: '1D' },
  '1W': { interval: '1wk', range: '5y', label: '1W' },
  '1M': { interval: '1mo', range: '10y', label: '1M' },
};

export function parseChartPayload(payload) {
  const result = payload?.chart?.result?.[0];
  if (!result) throw new Error(payload?.chart?.error?.description || 'No market data returned for this symbol.');
  const quote = result.indicators?.quote?.[0] || {};
  const candles = (result.timestamp || []).flatMap((time, i) => {
    const open = quote.open?.[i], high = quote.high?.[i], low = quote.low?.[i], close = quote.close?.[i];
    if (![time, open, high, low, close].every(Number.isFinite)) return [];
    return [{ time, open, high, low, close, volume: Number(quote.volume?.[i] || 0) }];
  });
  if (!candles.length) throw new Error('No valid candles received. The symbol may not be available from Yahoo Finance.');
  return { candles, meta: result.meta || {} };
}