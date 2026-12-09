import { useEffect, useMemo, useRef, useState } from 'react';
import { createChart, CandlestickSeries, HistogramSeries, LineSeries } from 'lightweight-charts';
import { INDIA_STOCKS, TIMEFRAMES, fromYahooSearch, toYahooSymbol, parseChartPayload } from './lib/market.js';
import { ema, rsi, vwap } from './lib/indicators.js';
import { analyzeStock, makeTradePlan } from './lib/analysis.js';
import { getSmartMoneyContext, backtestSmartMoney } from './lib/smart-money.js';

const money = (n) => Number.isFinite(n) ? '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '—';
const get = async (url) => { const response = await fetch(url); const body = await response.json(); if (!response.ok) throw new Error(body?.error || body?.chart?.error?.description || 'Market data request failed'); return body; };

export default function App() {
  const [stock, setStock] = useState({ symbol: 'RELIANCE', yahooSymbol: 'RELIANCE.NS', exchange: 'NSE', name: 'Reliance Industries' });
  const [query, setQuery] = useState('RELIANCE');
  const [results, setResults] = useState([]);
  const [timeframe, setTimeframe] = useState('1D');
  const [candles, setCandles] = useState([]);
  const [meta, setMeta] = useState({});
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('overview');
  const [watchlist, setWatchlist] = useState(() => { try { return JSON.parse(localStorage.getItem('stocklab-watchlist') || '[]'); } catch { return []; } });
  const [scannerRows, setScannerRows] = useState([]);
  const [scannerBusy, setScannerBusy] = useState(false);
  const [paperQty, setPaperQty] = useState('1');
  const [paperSide, setPaperSide] = useState('BUY');
  const [paperOrders, setPaperOrders] = useState(() => { try { return JSON.parse(localStorage.getItem('stocklab-paper-orders') || '[]'); } catch { return []; } });
  const chartRef = useRef(null);
  const chartHost = useRef(null);
  const analysis = useMemo(() => candles.length ? analyzeStock(candles) : null, [candles]);
  const plan = useMemo(() => candles.length ? makeTradePlan(candles) : null, [candles]);
  const smartMoney = useMemo(() => getSmartMoneyContext(candles), [candles]);
  const backtest = useMemo(() => backtestSmartMoney(candles), [candles]);

  useEffect(() => { localStorage.setItem('stocklab-watchlist', JSON.stringify(watchlist)); }, [watchlist]);
  useEffect(() => { localStorage.setItem('stocklab-paper-orders', JSON.stringify(paperOrders)); }, [paperOrders]);

  async function loadStock(nextStock = stock, nextTimeframe = timeframe) {
    setLoading(true); setError('');
    try {
      const tf = TIMEFRAMES[nextTimeframe];
      const symbol = nextStock.yahooSymbol || toYahooSymbol(nextStock.symbol, nextStock.exchange);
      const payload = await get(`/api/yahoo/v8/finance/chart/${encodeURIComponent(symbol)}?range=${tf.range}&interval=${tf.interval}&includePrePost=false`);
      const parsed = parseChartPayload(payload);
      setStock({ ...nextStock, yahooSymbol: symbol });
      setCandles(parsed.candles); setMeta(parsed.meta);
      setQuery(nextStock.symbol);
    } catch (e) { setError(e.message); setCandles([]); }
    finally { setLoading(false); }
  }

  useEffect(() => { loadStock(stock, timeframe); }, [timeframe]);

  async function searchStocks(event) {
    event?.preventDefault(); if (!query.trim()) return;
    setSearching(true); setError('');
    try {
      const data = await get(`/api/yahoo/v1/finance/search?q=${encodeURIComponent(query.trim())}&quotesCount=20&newsCount=0`);
      const found = (data?.quotes || []).map(fromYahooSearch).filter(Boolean);
      const unique = [...new Map(found.map(x => [x.yahooSymbol, x])).values()];
      setResults(unique);
      if (!unique.length) setError('No NSE/BSE equity match found. Try the company name or exact exchange symbol.');
    } catch (e) { setError(e.message); }
    finally { setSearching(false); }
  }

  function chooseStock(item) { setResults([]); setStock(item); setQuery(item.symbol); loadStock(item, timeframe); setTab('chart'); }
  function addWatch(item = stock) {
    setWatchlist(old => old.some(x => x.yahooSymbol === item.yahooSymbol) ? old : [...old, item]);
  }

  async function runScanner() {
    setScannerBusy(true); setError('');
    const candidates = INDIA_STOCKS.slice(0, 20);
    const rows = await Promise.all(candidates.map(async ([symbol, name, exchange]) => {
      try {
        const yahooSymbol = toYahooSymbol(symbol, exchange);
        const payload = await get(`/api/yahoo/v8/finance/chart/${yahooSymbol}?range=3mo&interval=1d`);
        const { candles: data } = parseChartPayload(payload);
        const a = analyzeStock(data);
        return { symbol, name, exchange, yahooSymbol, ...a };
      } catch { return null; }
    }));
    setScannerRows(rows.filter(Boolean).sort((a,b) => b.score - a.score));
    setScannerBusy(false);
  }

  function placePaperOrder() {
    if (!analysis || !(Number(paperQty) > 0)) return;
    setPaperOrders(old => [{ id: Date.now(), symbol: stock.symbol, exchange: stock.exchange, side: paperSide, quantity: Number(paperQty), price: analysis.price, createdAt: new Date().toISOString(), status: 'SIMULATED' }, ...old]);
  }

  useEffect(() => {
    if (!chartHost.current || !candles.length || tab !== 'chart') return;
    const chart = createChart(chartHost.current, {
      autoSize: true, layout: { background: { color: '#0c1424' }, textColor: '#9aa9bf' },
      grid: { vertLines: { color: '#1a2639' }, horzLines: { color: '#1a2639' } },
      rightPriceScale: { borderColor: '#25334a' }, timeScale: { borderColor: '#25334a', timeVisible: true },
      crosshair: { vertLine: { color: '#526783' }, horzLine: { color: '#526783' } },
    });
    chartRef.current = chart;
    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#16c784', downColor: '#ea596b', borderUpColor: '#16c784',
      borderDownColor: '#ea596b', wickUpColor: '#16c784', wickDownColor: '#ea596b',
    });
    candleSeries.setData(candles);
    const volume = chart.addSeries(HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: '' });
    volume.setData(candles.map(c => ({ time: c.time, value: c.volume, color: c.close >= c.open ? 'rgba(22,199,132,.35)' : 'rgba(234,89,107,.35)' })));
    chart.priceScale('').applyOptions({ scaleMargins: { top: .82, bottom: 0 } });
    const fast = ema(candles, 9), slow = ema(candles, 21);
    if (fast.length) chart.addSeries(LineSeries, { color: '#f5bd4f', lineWidth: 2, priceLineVisible: false }).setData(fast);
    if (slow.length) chart.addSeries(LineSeries, { color: '#58a6ff', lineWidth: 2, priceLineVisible: false }).setData(slow);
    chart.timeScale().fitContent();
    const observer = new ResizeObserver(() => chart.applyOptions({ width: chartHost.current?.clientWidth || 800, height: chartHost.current?.clientHeight || 430 }));
    observer.observe(chartHost.current);
    return () => { observer.disconnect(); chart.remove(); chartRef.current = null; };
  }, [candles, tab]);

  const latestRsi = rsi(candles).at(-1)?.value;
  const latestVwap = vwap(candles).at(-1)?.value;
  const currency = meta.currency || 'INR';

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-icon">S</span><div><b>StockLab</b><small>INDIA MARKETS</small></div></div>
      <nav>{[['overview','Overview'],['chart','Stock chart'],['scanner','Stock scanner'],['paper','Paper trading']].map(([id,label]) =>
        <button key={id} className={tab===id?'nav-item active':'nav-item'} onClick={()=>setTab(id)}>{label}</button>)}</nav>
      <div className="sidebar-note"><span className="live-dot"></span> NSE / BSE only</div>
    </aside>
    <main className="main">
      <header className="topbar"><div><span className="eyebrow">INDIAN EQUITY RESEARCH</span><h1>{tab==='overview'?'Market overview':tab==='chart'?'Stock analysis':tab==='scanner'?'Market scanner':'Paper trading'}</h1></div>
        <form className="search" onSubmit={searchStocks}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search NSE/BSE stock..." /><button disabled={searching}>{searching?'Searching…':'Search'}</button>
          {results.length>0 && <div className="search-results">{results.map(item=><button type="button" key={item.yahooSymbol} onClick={()=>chooseStock(item)}><b>{item.symbol}</b><span>{item.name} · {item.exchange}</span></button>)}</div>}
        </form>
      </header>
      {error && <div className="error-banner">{error}</div>}
      {tab==='overview' && <section>
        <div className="hero"><div><span className="eyebrow">SELECTED STOCK</span><h2>{stock.name}</h2><p>{stock.symbol} · {stock.exchange} · NSE/BSE equity</p></div><div className="hero-price">{analysis?money(analysis.price):'—'}<small>{analysis?analysis.change.toFixed(2)+'% today':'Loading market data'}</small></div></div>
        <div className="metrics">
          <Metric label="Last traded / latest close" value={analysis?money(analysis.price):'—'} />
          <Metric label="Trend" value={analysis?.direction || '—'} />
          <Metric label="RSI (14)" value={latestRsi?.toFixed(1) || '—'} />
          <Metric label="Technical view" value={analysis?.signal || '—'} />
        </div>
        <div className="two-col">
          <section className="panel"><div className="panel-head"><h3>Technical recommendation</h3><button className="link-button" onClick={()=>setTab('chart')}>Open analysis →</button></div>
            <div className="recommendation"><b>{analysis?.signal || 'Loading…'}</b><span>Signal strength: {analysis?.score ?? '—'}/100</span><p>{analysis?.direction==='Bullish'?'Price is above the short-term EMA structure. Check volume, resistance and risk before considering an entry.':analysis?.direction==='Bearish'?'Price is below the short-term EMA structure. Avoid treating a weak bounce as a confirmed reversal.':'Trend confirmation is mixed. Wait for price and moving-average alignment.'}</p></div>
          </section>
          <section className="panel"><div className="panel-head"><h3>Trade levels · educational</h3><span className="muted">Illustrative only</span></div>
            <div className="levels"><Level label="Entry reference" value={plan?.entry}/><Level label="Stop loss" value={plan?.stop}/><Level label="Target 1" value={plan?.target1}/><Level label="Target 2" value={plan?.target2}/></div>
          </section>
        </div>
        <div className="two-col">
          <section className="panel"><h3>Smart Money context</h3>
            <div className="level"><span>Liquidity sweep</span><b>{smartMoney.sweep ? smartMoney.sweep.direction : 'Not detected'}</b></div>
            <div className="level"><span>Bullish FVG</span><b>{smartMoney.bullishFvg ? money((smartMoney.bullishFvg.low+smartMoney.bullishFvg.high)/2) : '—'}</b></div>
            <div className="level"><span>Bearish FVG</span><b>{smartMoney.bearishFvg ? money((smartMoney.bearishFvg.low+smartMoney.bearishFvg.high)/2) : '—'}</b></div>
            <div className="level"><span>Current setup</span><b>{smartMoney.longSignal?'Bullish':smartMoney.shortSignal?'Bearish':'No confirmation'}</b></div>
          </section>
          <section className="panel"><h3>Historical strategy test</h3>
            <div className="levels"><div className="level"><span>Closed trades</span><b>{backtest.trades}</b></div><div className="level"><span>Win rate</span><b>{backtest.trades?backtest.winRate.toFixed(1)+'%':'—'}</b></div><div className="level"><span>Net R</span><b>{backtest.trades?backtest.netR.toFixed(2)+'R':'—'}</b></div><div className="level"><span>Expectancy</span><b>{backtest.trades?backtest.expectancy.toFixed(2)+'R':'—'}</b></div></div>
            <p className="muted">Rule-based test on currently loaded candles. Ambiguous exits and transaction costs are excluded.</p>
          </section>
        </div>
        <section className="panel"><div className="panel-head"><h3>Watchlist</h3><button onClick={()=>addWatch()} className="secondary">+ Add {stock.symbol}</button></div>
          {watchlist.length===0?<p className="muted">Your saved NSE/BSE stocks will appear here.</p>:<div className="watchlist">{watchlist.map(x=><button key={x.yahooSymbol} onClick={()=>chooseStock(x)}><b>{x.symbol}</b><span>{x.name} · {x.exchange}</span></button>)}</div>}
        </section>
      </section>}
      {tab==='chart' && <section>
        <div className="stock-heading"><div><h2>{stock.symbol} <span>{stock.exchange}</span></h2><p>{stock.name} · {money(analysis?.price)}</p></div><button className="secondary" onClick={()=>addWatch()}>☆ Add to watchlist</button></div>
        <div className="timeframes">{Object.keys(TIMEFRAMES).map(k=><button key={k} className={timeframe===k?'selected':''} onClick={()=>setTimeframe(k)}>{k}</button>)}</div>
        <div className="panel chart-panel"><div className="chart-labels"><span>Price · EMA 9 / EMA 21 · Volume</span><span>{meta.exchangeName || stock.exchange} · {meta.exchangeTimezoneName || 'Asia/Kolkata'}</span></div><div ref={chartHost} className="chart" />{loading&&<div className="chart-loading">Loading candles…</div>}</div>
        <div className="metrics compact"><Metric label="RSI 14" value={latestRsi?.toFixed(1)||'—'}/><Metric label="VWAP" value={money(latestVwap)}/><Metric label="ATR 14" value={money(analysis?.atr)}/><Metric label="Signal" value={analysis?.signal||'—'}/></div>
        <section className="panel"><h3>Smart Money signals</h3>
          <div className="levels"><div className="level"><span>Setup</span><b>{smartMoney.longSignal?'Bullish':smartMoney.shortSignal?'Bearish':'No confirmed setup'}</b></div><div className="level"><span>Liquidity sweep</span><b>{smartMoney.sweep?.direction || 'None detected'}</b></div></div>
          <p className="muted">FVG and order-block zones are heuristic price-action context. Confirm with price action and risk controls.</p>
        </section>
        <div className="two-col"><section className="panel"><h3>Support</h3>{analysis?.levels.supports.slice(0,4).map((x,i)=><Level key={i} label={`Level ${i+1} · ${x.touches} touches`} value={x.price}/>)}</section><section className="panel"><h3>Resistance</h3>{analysis?.levels.resistances.slice(0,4).map((x,i)=><Level key={i} label={`Level ${i+1} · ${x.touches} touches`} value={x.price}/>)}</section></div>
      </section>}
      {tab==='scanner' && <section><div className="panel-head"><div><h2>NSE/BSE stock scanner</h2><p className="muted">Scans a curated liquid-stock universe using EMA trend, RSI and support/resistance context.</p></div><button onClick={runScanner} disabled={scannerBusy}>{scannerBusy?'Scanning…':'Run scan'}</button></div>
        <div className="table-wrap"><table><thead><tr><th>Stock</th><th>Exchange</th><th>Price</th><th>Trend</th><th>RSI</th><th>Score</th><th>Signal</th></tr></thead><tbody>{scannerRows.map(x=><tr key={x.yahooSymbol} onClick={()=>chooseStock(x)}><td><b>{x.symbol}</b><small>{x.name}</small></td><td>{x.exchange}</td><td>{money(x.price)}</td><td>{x.direction}</td><td>{x.rsi?.toFixed(1)||'—'}</td><td>{x.score}</td><td><span className={x.signal==='BUY SETUP'?'signal buy':x.signal==='SELL / AVOID'?'signal sell':'signal wait'}>{x.signal}</span></td></tr>)}</tbody></table></div>
        {!scannerRows.length&&!scannerBusy&&<p className="muted">Run the scan to retrieve the latest available daily data. Unsupported or unavailable symbols are skipped.</p>}
      </section>}
      {tab==='paper' && <section><div className="panel"><h2>Paper trading</h2><p className="muted">Simulated orders only. No broker connection and no real-money execution.</p><div className="order-form"><label>Selected stock<strong>{stock.symbol} · {stock.exchange}</strong></label><label>Side<select value={paperSide} onChange={e=>setPaperSide(e.target.value)}><option>BUY</option><option>SELL</option></select></label><label>Quantity<input type="number" min="1" value={paperQty} onChange={e=>setPaperQty(e.target.value)}/></label><label>Reference price<strong>{money(analysis?.price)}</strong></label><button onClick={placePaperOrder} disabled={!analysis}>Record simulated order</button></div></div>
        <div className="panel"><h3>Simulated order history</h3>{paperOrders.length?<div className="table-wrap"><table><thead><tr><th>Date</th><th>Stock</th><th>Side</th><th>Qty</th><th>Price</th><th>Status</th></tr></thead><tbody>{paperOrders.map(x=><tr key={x.id}><td>{new Date(x.createdAt).toLocaleString('en-IN')}</td><td>{x.symbol} · {x.exchange}</td><td>{x.side}</td><td>{x.quantity}</td><td>{money(x.price)}</td><td>{x.status}</td></tr>)}</tbody></table></div>:<p className="muted">No simulated orders yet.</p>}</div>
      </section>}
      <footer>Market data via Yahoo Finance. Quotes may be delayed, incomplete or unavailable. Technical signals are rule-based research aids, not investment advice.</footer>
    </main>
  </div>;
}

function Metric({label,value}) { return <div className="metric"><span>{label}</span><b>{value}</b></div>; }
function Level({label,value}) { return <div className="level"><span>{label}</span><b>{money(value)}</b></div>; }