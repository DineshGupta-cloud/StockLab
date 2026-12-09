import { useEffect, useMemo, useState } from "react";
import { Activity, BarChart3, Bell, Bookmark, Search, TrendingUp, RefreshCw } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getMarketOverview, getPopularStocks, getRecentStocks, getStockHistory, getStockRecommendations, getStocksByCategory, searchStocks, STARTER_STOCKS, STOCK_CATEGORIES } from "./api";
import AuthPanel from "./components/AuthPanel";
import WorkspacePanel from "./components/WorkspacePanel";

const fmt = n => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n);
const RECENT_KEY = "stocklab.recentStocks";
const SELECTED_KEY = "stocklab.selectedStock";

function readStoredValue(key, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [results, setResults] = useState(() => getPopularStocks());
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeCategory, setActiveCategory] = useState("Popular");
  const [recentSymbols, setRecentSymbols] = useState(() => {
    const saved = readStoredValue(RECENT_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });
  const [session, setSession] = useState(null);
  const [watchlistCount, setWatchlistCount] = useState(0);
  const [selected, setSelected] = useState(() => {
    const stored = readStoredValue(SELECTED_KEY, "RELIANCE");
    return STARTER_STOCKS.some(stock => stock.symbol === stored) ? stored : "RELIANCE";
  });
  const [period, setPeriod] = useState("6mo");
  const [interval, setInterval] = useState("1d");
  const [stock, setStock] = useState(null);
  const [market, setMarket] = useState(null);
  const [marketError, setMarketError] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [recommendationMeta, setRecommendationMeta] = useState(null);
  const [recommendationError, setRecommendationError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadResults = query.trim()
      ? searchStocks(query)
      : Promise.resolve(getStocksByCategory(activeCategory || "Popular"));
    loadResults.then(data => {
      if (active) {
        setResults(data);
        setActiveIndex(0);
      }
    });
    return () => { active = false; };
  }, [query, activeCategory]);

  useEffect(() => {
    let active = true;
    getMarketOverview()
      .then(data => { if (active) { setMarket(data); setMarketError(""); } })
      .catch(err => { if (active) setMarketError(err.message); });
    return () => { active = false; };
  }, [refreshKey]);

  useEffect(() => {
    let active = true;
    getStockRecommendations()
      .then(data => { if (active) { setRecommendations(data.recommendations || []); setRecommendationMeta(data); setRecommendationError(""); } })
      .catch(err => { if (active) setRecommendationError(err.message); });
    return () => { active = false; };
  }, [refreshKey]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setStock(null);
    getStockHistory(selected, period, interval).then(data => active && setStock(data))
      .catch(err => { if (active) { setStock(null); setError(err.message); } })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [selected, period, interval]);

  const chartData = useMemo(() => (stock?.history || []).map(row => ({
    ...row, label: new Date(row.time).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
  })), [stock]);
  const positive = (stock?.change ?? 0) >= 0;
  const selectedStock = STARTER_STOCKS.find(item => item.symbol === selected);
  const recentStocks = getRecentStocks(recentSymbols);

  const choose = symbol => {
    setSelected(symbol);
    setQuery("");
    setResults(getPopularStocks());
    setActiveCategory("Popular");
    setActiveIndex(0);
    setSearchOpen(false);
    const nextRecent = [symbol, ...recentSymbols.filter(item => item !== symbol)].slice(0, 6);
    setRecentSymbols(nextRecent);
    try {
      window.localStorage.setItem(SELECTED_KEY, JSON.stringify(symbol));
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(nextRecent));
    } catch { /* Search and selection continue when browser storage is unavailable. */ }
  };

  const selectCategory = category => {
    setActiveCategory(category);
    setQuery("");
    setResults(getStocksByCategory(category));
    setActiveIndex(0);
    setSearchOpen(true);
  };

  const handleSearchKeyDown = event => {
    if (event.key === "Escape") {
      setSearchOpen(false);
      setActiveIndex(0);
      return;
    }
    if (event.key === "ArrowDown" && results.length) {
      event.preventDefault();
      setSearchOpen(true);
      setActiveIndex(index => (index + 1) % results.length);
    }
    if (event.key === "ArrowUp" && results.length) {
      event.preventDefault();
      setSearchOpen(true);
      setActiveIndex(index => (index - 1 + results.length) % results.length);
    }
    if (event.key === "Enter" && searchOpen && results[activeIndex]) {
      event.preventDefault();
      choose(results[activeIndex].symbol);
    }
  };

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark"><Activity size={20}/></span><span>Stock<span className="accent">Lab</span></span></div>
      <div className="eyebrow">WORKSPACE</div>
      <nav><a className="nav-item active"><BarChart3 size={17}/> Overview</a><a className="nav-item"><TrendingUp size={17}/> Charts & Analysis</a><a className="nav-item"><Search size={17}/> Stock Scanner <small>SOON</small></a><a className="nav-item"><Bookmark size={17}/> Watchlists</a></nav>
      <div className="sidebar-bottom"><span className="live-dot"/> <span>Yahoo Finance · delayed</span></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><div className="eyebrow">INDIAN EQUITY MARKETS</div><h1>Market overview</h1></div><div className="top-actions"><AuthPanel onSessionChange={setSession}/><span className="market-pill"><i/> NSE / BSE</span><button className="icon-button" aria-label="Notifications"><Bell size={18}/></button></div></header>
      <section className="welcome"><div><h2>Research with clarity.</h2><p>Your stock analysis workspace, built around Indian equities.</p></div><span className="muted">Data may be delayed</span></section>
      <section className="market-strip" aria-label="Indian market indices">
        <div className="market-strip-heading"><div><div className="eyebrow">MARKET PULSE</div><h2>Indian market snapshot</h2></div><button className="refresh-button" onClick={() => setRefreshKey(value => value + 1)}><RefreshCw size={13}/> Refresh</button></div>
        <div className="market-index-grid">
          {["NIFTY 50", "SENSEX"].map(name => {
            const item = market?.indices?.find(index => index.name === name);
            const up = (item?.change ?? 0) >= 0;
            return <div className="panel market-index-card" key={name}><span>{name}</span>{item?.value != null ? <><strong>{fmt(item.value)}</strong><small className={up ? "positive" : "negative"}>{up ? "+" : ""}{fmt(item.change)} ({item.changePercent}%)</small><small className="market-asof">As of {item.time}</small></> : <><strong>—</strong><small>{item?.error || (marketError ? "Data unavailable" : "Loading index…")}</small></>}</div>;
          })}
        </div>
        <div className="market-source-note">Source: {market?.provider || "Yahoo Finance"} · Indicative and delayed, not a real-time exchange feed.</div>
      </section>
      <section className="public-stock-search" aria-label="Stock selector">
        <label htmlFor="public-stock-search">Find a stock</label>
        <div className="public-search-control">
          <Search size={17}/>
          <input id="public-stock-search" role="combobox" aria-autocomplete="list" aria-controls="stock-search-options" aria-expanded={searchOpen} aria-activedescendant={searchOpen && results[activeIndex] ? `stock-option-${results[activeIndex].symbol}` : undefined} value={query} onChange={event => { setQuery(event.target.value); setActiveCategory(""); setSearchOpen(true); }} onFocus={() => { setSearchOpen(true); if (!query.trim()) { setActiveCategory("Popular"); setResults(getPopularStocks()); } }} onKeyDown={handleSearchKeyDown} placeholder="Search company or NSE symbol (e.g. TCS, Reliance, HDFC Bank)" autoComplete="off"/>
          {query && <button type="button" onClick={() => { setQuery(""); setActiveCategory("Popular"); setResults(getPopularStocks()); setActiveIndex(0); setSearchOpen(true); }} aria-label="Clear stock search">Clear</button>}
        </div>
        <div className="stock-category-row" aria-label="Stock categories">
          {STOCK_CATEGORIES.map(category => <button type="button" key={category} className={activeCategory === category ? "active" : ""} onClick={() => selectCategory(category)}>{category}</button>)}
        </div>
        {searchOpen && <div className="public-search-results" id="stock-search-options" role="listbox" aria-label="Stock search results">
          {!query.trim() && recentStocks.length > 0 && <div className="recent-stock-section"><div className="stock-results-heading">Recently viewed</div><div className="recent-stock-chips">{recentStocks.map(item => <button type="button" key={item.symbol} onClick={() => choose(item.symbol)}>{item.symbol}</button>)}</div></div>}
          {results.length ? <>
            {!query.trim() && <div className="stock-results-heading">{activeCategory || "Popular stocks"}</div>}
            {results.map((item, index) => <button type="button" role="option" aria-selected={activeIndex === index} id={`stock-option-${item.symbol}`} className={activeIndex === index ? "keyboard-active" : ""} key={item.symbol} onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(item.symbol)}>
              <span><b>{item.symbol}</b><small>{item.name}</small></span><span className="stock-result-meta"><small>{item.sector}</small><span className="tag">{item.exchange}</span></span>
            </button>)}
          </> : <p>No matching stock in the current curated catalogue. Try a symbol such as TCS or INFY.</p>}
          <div className="stock-search-footer">Use ↑ ↓ to navigate · Enter to select · Esc to close</div>
        </div>}
        <div className="selected-stock-caption">Selected: <strong>{selectedStock?.name || selected}</strong> <span>({selected} · NSE)</span></div>
      </section>
      <section className="metrics">
        <Metric title="Selected stock" value={stock?.symbol?.replace(".NS","").replace(".BO","") || selected} note={selectedStock?.name || "NSE · Equity"}/>
        <Metric title="Last available close" value={stock ? `₹${fmt(stock.latest.close)}` : "—"} note={stock?.latest?.time || "Waiting for data"}/>
        <Metric title="Previous session change" value={stock ? `${positive?"+":""}${fmt(stock.change)} (${stock.changePercent}%)` : "—"} note="Compared with prior candle" tone={stock ? (positive?"positive":"negative") : ""}/>
        <Metric title="Watchlist" value={watchlistCount} note={session ? "Stocks in selected list" : "Sign in to save stocks"}/>
      </section>
      <section className="panel recommendations-panel">
        <div className="panel-head recommendation-heading"><div><div className="eyebrow">RULES-BASED STOCK IDEAS</div><h3>Stock recommendations</h3><p>Screened by price trend, 3-month momentum, RSI and relative volume.</p></div><button className="refresh-button" onClick={() => setRefreshKey(value => value + 1)}><RefreshCw size={13}/> Refresh screen</button></div>
        {recommendationError ? <div className="recommendation-empty"><b>Recommendations unavailable</b><span>{recommendationError}</span><small>Market-data API may be sleeping or rate-limited. Retry in a moment.</small></div> : recommendations.length ? <div className="recommendation-grid">
          {recommendations.slice(0, 6).map((item, index) => <article className="recommendation-card" key={item.symbol}>
            <div className="recommendation-top"><span className="recommendation-rank">#{index + 1}</span><span className={item.signal === "Positive setup" ? "signal-positive" : item.signal === "Watch" ? "signal-watch" : "signal-weak"}>{item.signal}</span></div>
            <div className="recommendation-stock"><strong>{item.symbol}</strong><span className={(item.changePercent ?? 0) >= 0 ? "positive" : "negative"}>{(item.changePercent ?? 0) >= 0 ? "+" : ""}{fmt(item.changePercent ?? 0)}%</span></div>
            <div className="recommendation-score"><span>Technical score</span><strong>{item.score}/100</strong></div>
            <div className="score-track"><i style={{width: `${item.score}%`}}/></div>
            <div className="recommendation-stats"><span>RSI(14) <b>{item.rsi14 ?? "—"}</b></span><span>3M momentum <b>{fmt(item.momentum3m)}%</b></span></div>
            <ul>{(item.reasons || []).slice(0, 3).map(reason => <li key={reason}>{reason}</li>)}</ul>
            <button className="view-stock-button" onClick={() => choose(item.symbol)}>View stock chart <TrendingUp size={13}/></button>
          </article>)}
        </div> : <div className="recommendation-empty">{recommendationMeta?.dataAvailable === false ? "Market data is currently unavailable for screening. Please retry shortly." : recommendationMeta ? "No stocks passed the current data-quality and screening rules." : "Loading stock screening results…"}</div>}
        <div className="recommendation-disclaimer">{recommendationMeta?.method || "Rules-based technical screen"} · {recommendationMeta?.provider || "Yahoo Finance"} · {recommendationMeta?.disclaimer || "Educational screening only; not personalized investment advice."}</div>
      </section>
      <div className="content-grid">
        <section className="panel chart-panel">
          <div className="panel-head chart-panel-heading"><div><div className="eyebrow">PRICE PERFORMANCE</div><h3>{selected} <span className="tag">NSE</span></h3></div><div className="chart-controls"><div className="periods" aria-label="Chart time range">{["1mo","3mo","6mo","1y","2y","5y","max"].map(p=><button key={p} className={period===p?"selected":""} onClick={()=>setPeriod(p)}>{p.toUpperCase()}</button>)}</div><div className="periods interval-controls" aria-label="Chart candle interval">{[{value:"1d",label:"Daily"},{value:"1wk",label:"Weekly"},{value:"1mo",label:"Monthly"}].map(item=><button key={item.value} className={interval===item.value?"selected":""} onClick={()=>setInterval(item.value)}>{item.label}</button>)}</div></div></div>
          {loading ? <div className="state">Loading historical prices…</div> : error ? <div className="state error"><b>Market data unavailable</b><p>{error}</p><small>Stock search still works. Check the market-data API and retry.</small></div> : <div className="chart-wrap"><div className="chart-summary"><strong>₹{stock ? fmt(stock.latest.close) : "—"}</strong><span className={positive?"positive":"negative"}>{stock ? `${positive?"+":""}${fmt(stock.change)} (${stock.changePercent}%)` : ""}</span></div>
            {stock && <div className="quote-detail-grid"><div><span>Open</span><b>₹{fmt(stock.latest.open)}</b></div><div><span>High</span><b>₹{fmt(stock.latest.high)}</b></div><div><span>Low</span><b>₹{fmt(stock.latest.low)}</b></div><div><span>Volume</span><b>{fmt(stock.latest.volume)}</b></div></div>}<div className="price-chart-area"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{top:18,right:8,left:0,bottom:0}}><defs><linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#38bdf8" stopOpacity={0.24}/><stop offset="100%" stopColor="#38bdf8" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#202b3c" vertical={false}/><XAxis dataKey="label" tick={{fill:"#78869b",fontSize:11}} axisLine={false} tickLine={false} minTickGap={35}/><YAxis domain={["auto","auto"]} orientation="right" tick={{fill:"#78869b",fontSize:11}} axisLine={false} tickLine={false} width={58} tickFormatter={v=>`₹${v}`}/><Tooltip contentStyle={{background:"#101a2a",border:"1px solid #29364a",borderRadius:10,color:"#e8eef7"}} formatter={v=>[`₹${fmt(v)}`,"Close"]}/><Area type="monotone" dataKey="close" stroke="#38bdf8" strokeWidth={2} fill="url(#priceFill)" dot={false}/></AreaChart></ResponsiveContainer></div></div>}
          <div className="chart-foot"><span>Source: {stock?.provider || "Yahoo Finance"}</span><span>{interval === "1d" ? "Daily" : interval === "1wk" ? "Weekly" : "Monthly"} candles · INR · {period.toUpperCase()}</span></div>
        </section>
        <WorkspacePanel key={session?.user?.id || "guest"} session={session} query={query} setQuery={setQuery} results={results} onChoose={choose} onWatchlistCountChange={setWatchlistCount}/>
      </div>
      <section className="feature-row"><div className="panel feature"><Activity/><div><small>NEXT MODULE</small><h3>Technical analysis</h3><p>EMA, RSI, VWAP, ATR and support/resistance tools.</p></div><span>PLANNED</span></div><div className="panel feature"><Search/><div><small>NEXT MODULE</small><h3>Stock scanner</h3><p>Filter stocks by trend, volume, momentum and rules.</p></div><span>PLANNED</span></div></section>
      <footer>StockLab is an educational research tool. Data may be delayed or inaccurate. Not investment advice.</footer>
    </main>
  </div>;
}

function Metric({title,value,note,tone=""}) {
  return <div className="metric panel"><span>{title}</span><strong className={tone}>{value}</strong><small>{note}</small></div>;
}
