import { useEffect, useMemo, useState } from "react";
import { Activity, BarChart3, Bell, Bookmark, ChevronDown, Search, TrendingDown, TrendingUp } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getStockHistory, searchStocks } from "./api";
import AuthPanel from "./components/AuthPanel";
import WorkspacePanel from "./components/WorkspacePanel";

const fmt = n => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n);

export default function App() {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [session, setSession] = useState(null);
  const [watchlistCount, setWatchlistCount] = useState(0);
  const [selected, setSelected] = useState("RELIANCE");
  const [period, setPeriod] = useState("6mo");
  const [stock, setStock] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => searchStocks(query).then(data => active && setResults(data)).catch(() => active && setResults([])), 180);
    return () => { active = false; clearTimeout(timer); };
  }, [query]);
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    getStockHistory(selected, period).then(data => active && setStock(data))
      .catch(err => { if (active) { setStock(null); setError(err.message); } })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [selected, period]);

  const chartData = useMemo(() => (stock?.history || []).map(row => ({
    ...row, label: new Date(row.time).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
  })), [stock]);
  const positive = (stock?.change ?? 0) >= 0;
  const choose = symbol => { setSelected(symbol); setQuery(""); setResults([]); setSearchOpen(false); };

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
      <section className="public-stock-search" aria-label="Stock selector">
        <label htmlFor="public-stock-search">Find a stock</label>
        <div className="public-search-control">
          <Search size={17}/>
          <input id="public-stock-search" value={query} onChange={event => setQuery(event.target.value)} onFocus={() => setSearchOpen(true)} onKeyDown={event => { if (event.key === "Escape") setSearchOpen(false); }} placeholder="Search by company name or symbol (e.g. TCS, Reliance, HDFC Bank)" autoComplete="off"/>
          {query && <button type="button" onClick={() => { setQuery(""); setResults([]); setSearchOpen(true); }} aria-label="Clear stock search">Clear</button>}
        </div>
        {(query.trim() || searchOpen) && <div className="public-search-results">
          {results.length ? results.map(item => <button type="button" key={item.symbol} onClick={() => choose(item.symbol)}>
            <span><b>{item.symbol}</b><small>{item.name}</small></span><span className="tag">{item.exchange || "NSE"}</span>
          </button>) : <p>No matching stock found in the available starter list.</p>}
        </div>}
      </section>
      <section className="metrics">
        <Metric title="Selected stock" value={stock?.symbol?.replace(".NS","").replace(".BO","") || selected} note="NSE · Equity"/>
        <Metric title="Last available close" value={stock ? `₹${fmt(stock.latest.close)}` : "—"} note={stock?.latest?.time || "Waiting for data"}/>
        <Metric title="Previous session change" value={stock ? `${positive?"+":""}${fmt(stock.change)} (${stock.changePercent}%)` : "—"} note="Compared with prior candle" tone={stock ? (positive?"positive":"negative") : ""}/>
        <Metric title="Watchlist" value={watchlistCount} note={session ? "Stocks in selected list" : "Sign in to save stocks"}/>
      </section>
      <div className="content-grid">
        <section className="panel chart-panel">
          <div className="panel-head"><div><div className="eyebrow">PRICE PERFORMANCE</div><h3>{selected} <span className="tag">NSE</span></h3></div><div className="periods">{["1mo","3mo","6mo","1y","2y"].map(p=><button key={p} className={period===p?"selected":""} onClick={()=>setPeriod(p)}>{p.toUpperCase()}</button>)}</div></div>
          {loading ? <div className="state">Loading historical prices…</div> : error ? <div className="state error"><b>Market data unavailable</b><p>{error}</p><small>Check API deployment and retry.</small></div> : <div className="chart-wrap"><div className="chart-summary"><strong>₹{stock ? fmt(stock.latest.close) : "—"}</strong><span className={positive?"positive":"negative"}>{stock ? `${positive?"+":""}${fmt(stock.change)} (${stock.changePercent}%)` : ""}</span></div><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{top:18,right:8,left:0,bottom:0}}><defs><linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#38bdf8" stopOpacity={0.24}/><stop offset="100%" stopColor="#38bdf8" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#202b3c" vertical={false}/><XAxis dataKey="label" tick={{fill:"#78869b",fontSize:11}} axisLine={false} tickLine={false} minTickGap={35}/><YAxis domain={["auto","auto"]} orientation="right" tick={{fill:"#78869b",fontSize:11}} axisLine={false} tickLine={false} width={58} tickFormatter={v=>`₹${v}`}/><Tooltip contentStyle={{background:"#101a2a",border:"1px solid #29364a",borderRadius:10,color:"#e8eef7"}} formatter={v=>[`₹${fmt(v)}`,"Close"]}/><Area type="monotone" dataKey="close" stroke="#38bdf8" strokeWidth={2} fill="url(#priceFill)" dot={false}/></AreaChart></ResponsiveContainer></div>}
          <div className="chart-foot"><span>Source: {stock?.provider || "Yahoo Finance"}</span><span>Historical close prices · INR</span></div>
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
