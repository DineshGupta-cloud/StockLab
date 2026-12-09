import { useEffect, useState } from "react";
import { BriefcaseBusiness, Check, CircleUserRound, ListPlus, Plus, Save, Trash2 } from "lucide-react";
import { supabase } from "../lib/supabase";

const money = value => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2,
}).format(Number(value || 0));

export default function WorkspacePanel({ session, query, setQuery, results, onChoose, onWatchlistCountChange }) {
  const [tab, setTab] = useState("watchlists");
  const [profile, setProfile] = useState(null);
  const [displayName, setDisplayName] = useState("");
  const [watchlists, setWatchlists] = useState([]);
  const [watchlistId, setWatchlistId] = useState("");
  const [items, setItems] = useState([]);
  const [portfolios, setPortfolios] = useState([]);
  const [newWatchlistName, setNewWatchlistName] = useState("");
  const [newPortfolioName, setNewPortfolioName] = useState("");
  const [initialCapital, setInitialCapital] = useState("100000");
  const [exchange, setExchange] = useState("NSE");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      if (!session?.user?.id || !supabase) {
        setProfile(null); setDisplayName(""); setWatchlists([]); setWatchlistId("");
        setItems([]); setPortfolios([]); onWatchlistCountChange(0);
        return;
      }
      setLoading(true); setError(""); setNotice("");
      try {
        const [profileResult, listsResult, portfoliosResult] = await Promise.all([
          supabase.from("profiles").select("id,display_name,role").eq("id", session.user.id).single(),
          supabase.from("watchlists").select("id,name,is_default,created_at").order("is_default", { ascending: false }).order("created_at"),
          supabase.from("portfolios").select("id,name,currency,initial_capital,created_at").order("created_at"),
        ]);
        if (profileResult.error) throw profileResult.error;
        if (listsResult.error) throw listsResult.error;
        if (portfoliosResult.error) throw portfoliosResult.error;
        if (!active) return;
        setProfile(profileResult.data);
        setDisplayName(profileResult.data.display_name || "");
        setWatchlists(listsResult.data || []);
        setPortfolios(portfoliosResult.data || []);
        const preferred = (listsResult.data || []).find(list => list.is_default) || listsResult.data?.[0];
        setWatchlistId(preferred?.id || "");
        onWatchlistCountChange(0);
      } catch (loadError) {
        if (active) setError(loadError.message || "Unable to load your workspace.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [session?.user?.id, onWatchlistCountChange]);

  useEffect(() => {
    let active = true;
    async function loadItems() {
      if (!session?.user?.id || !watchlistId || !supabase) {
        setItems([]); onWatchlistCountChange(0); return;
      }
      const { data, error: itemsError } = await supabase
        .from("watchlist_items")
        .select("id,symbol,exchange,created_at")
        .eq("watchlist_id", watchlistId)
        .order("created_at");
      if (!active) return;
      if (itemsError) {
        setError(itemsError.message);
        setItems([]);
        onWatchlistCountChange(0);
      } else {
        setItems(data || []);
        onWatchlistCountChange(data?.length || 0);
      }
    }
    loadItems();
    return () => { active = false; };
  }, [session?.user?.id, watchlistId, onWatchlistCountChange]);

  const selectedWatchlist = watchlists.find(list => list.id === watchlistId);
  const run = async action => {
    setBusy(true); setError(""); setNotice("");
    try { await action(); }
    catch (actionError) { setError(actionError.code === "23505" ? "This stock is already in the selected watchlist." : actionError.message || "The change could not be saved."); }
    finally { setBusy(false); }
  };

  const saveProfile = event => {
    event.preventDefault();
    const cleanName = displayName.trim();
    if (!cleanName || cleanName.length > 80) {
      setError("Display name must contain 1 to 80 characters."); return;
    }
    run(async () => {
      const { data, error: updateError } = await supabase
        .from("profiles").update({ display_name: cleanName })
        .eq("id", session.user.id).select("id,display_name,role").single();
      if (updateError) throw updateError;
      setProfile(data); setDisplayName(data.display_name); setNotice("Profile updated.");
    });
  };

  const createWatchlist = event => {
    event.preventDefault();
    const name = newWatchlistName.trim();
    if (!name || name.length > 60) { setError("Watchlist name must contain 1 to 60 characters."); return; }
    run(async () => {
      const { data, error: insertError } = await supabase
        .from("watchlists").insert({ name }).select("id,name,is_default,created_at").single();
      if (insertError) throw insertError;
      setWatchlists(current => [...current, data]); setWatchlistId(data.id);
      setNewWatchlistName(""); setNotice("Watchlist created.");
    });
  };

  const renameWatchlist = () => {
    const name = window.prompt("New watchlist name", selectedWatchlist?.name || "");
    if (name === null) return;
    const cleanName = name.trim();
    if (!cleanName || cleanName.length > 60) { setError("Name must contain 1 to 60 characters."); return; }
    run(async () => {
      const { data, error: updateError } = await supabase.from("watchlists")
        .update({ name: cleanName }).eq("id", watchlistId).select("id,name,is_default,created_at").single();
      if (updateError) throw updateError;
      setWatchlists(current => current.map(list => list.id === data.id ? data : list));
      setNotice("Watchlist renamed.");
    });
  };

  const deleteWatchlist = () => {
    if (!selectedWatchlist || selectedWatchlist.is_default) return;
    if (!window.confirm(`Delete "${selectedWatchlist.name}" and its items?`)) return;
    run(async () => {
      const { error: deleteError } = await supabase.from("watchlists").delete().eq("id", watchlistId);
      if (deleteError) throw deleteError;
      const remaining = watchlists.filter(list => list.id !== watchlistId);
      setWatchlists(remaining);
      setWatchlistId((remaining.find(list => list.is_default) || remaining[0])?.id || "");
      setNotice("Watchlist deleted.");
    });
  };

  const addSymbol = (rawSymbol, suggestedExchange = "NSE") => {
    if (!watchlistId) { setError("Create a watchlist before adding stocks."); return; }
    const suffix = rawSymbol.toUpperCase().endsWith(".BO") ? "BSE" : rawSymbol.toUpperCase().endsWith(".NS") ? "NSE" : suggestedExchange;
    const symbol = rawSymbol.toUpperCase().replace(/\.(NS|BO)$/, "");
    run(async () => {
      const { data, error: insertError } = await supabase.from("watchlist_items")
        .insert({ watchlist_id: watchlistId, symbol, exchange: suffix })
        .select("id,symbol,exchange,created_at").single();
      if (insertError) throw insertError;
      setItems(current => [...current, data]);
      onWatchlistCountChange(items.length + 1);
      setNotice(`${symbol} added to ${selectedWatchlist?.name || "watchlist"}.`);
    });
  };

  const removeItem = item => run(async () => {
    const { error: deleteError } = await supabase.from("watchlist_items").delete().eq("id", item.id);
    if (deleteError) throw deleteError;
    setItems(current => current.filter(row => row.id !== item.id));
    onWatchlistCountChange(Math.max(0, items.length - 1));
    setNotice(`${item.symbol} removed.`);
  });

  const createPortfolio = event => {
    event.preventDefault();
    const name = newPortfolioName.trim();
    const capital = Number(initialCapital);
    if (!name || name.length > 60) { setError("Portfolio name must contain 1 to 60 characters."); return; }
    if (!Number.isFinite(capital) || capital <= 0 || capital > 9999999999999999) {
      setError("Enter a valid positive starting capital in INR."); return;
    }
    run(async () => {
      const { data, error: insertError } = await supabase.from("portfolios")
        .insert({ name, initial_capital: initialCapital.trim() })
        .select("id,name,currency,initial_capital,created_at").single();
      if (insertError) throw insertError;
      setPortfolios(current => [...current, data]); setNewPortfolioName("");
      setInitialCapital("100000"); setNotice("Paper portfolio created.");
    });
  };

  if (!session) {
    return <section className="panel watch-panel workspace-locked">
      <div className="eyebrow">PERSONAL WORKSPACE</div>
      <h3>Sign in to save your research</h3>
      <p>Your profile, watchlists and paper portfolios are private to your account. Sign in to manage them across devices.</p>
    </section>;
  }

  return <section className="panel watch-panel workspace-panel">
    <div className="panel-head">
      <div><div className="eyebrow">YOUR WORKSPACE</div><h3>Account & saved data</h3></div>
      <span className="tag">{loading ? "SYNCING" : "PRIVATE"}</span>
    </div>
    <div className="workspace-tabs" role="tablist" aria-label="Workspace sections">
      <button className={tab === "watchlists" ? "active" : ""} onClick={() => setTab("watchlists")}><ListPlus size={14}/> Watchlists</button>
      <button className={tab === "portfolios" ? "active" : ""} onClick={() => setTab("portfolios")}><BriefcaseBusiness size={14}/> Portfolios</button>
      <button className={tab === "profile" ? "active" : ""} onClick={() => setTab("profile")}><CircleUserRound size={14}/> Profile</button>
    </div>
    {error && <div className="workspace-alert error" role="alert">{error}</div>}
    {notice && <div className="workspace-alert success" role="status"><Check size={13}/>{notice}</div>}
    {loading ? <div className="state workspace-state">Loading your private workspace…</div> : <>
      {tab === "watchlists" && <>
        <form className="workspace-create" onSubmit={createWatchlist}>
          <input aria-label="New watchlist name" value={newWatchlistName} onChange={e => setNewWatchlistName(e.target.value)} placeholder="New watchlist name" maxLength={60}/>
          <button className="workspace-primary" disabled={busy}><Plus size={14}/> Create</button>
        </form>
        <div className="watchlist-select-row">
          <select aria-label="Select watchlist" value={watchlistId} onChange={e => setWatchlistId(e.target.value)}>
            {watchlists.map(list => <option key={list.id} value={list.id}>{list.name}{list.is_default ? " · Default" : ""}</option>)}
          </select>
          {selectedWatchlist && <button className="workspace-icon-button" title="Rename watchlist" onClick={renameWatchlist} disabled={busy}>Rename</button>}
          {selectedWatchlist && !selectedWatchlist.is_default && <button className="workspace-icon-button danger" title="Delete watchlist" onClick={deleteWatchlist} disabled={busy}><Trash2 size={14}/></button>}
        </div>
        <div className="search-box"><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search NSE / BSE stocks…"/><select aria-label="Exchange" value={exchange} onChange={e => setExchange(e.target.value)}><option>NSE</option><option>BSE</option></select></div>
        {query && <div className="search-results">{results.length ? results.map(item => <button key={item.symbol} onClick={() => { onChoose(item.symbol); addSymbol(item.symbol, item.exchange || exchange); setQuery(""); }}><span><b>{item.symbol}</b><small>{item.name}</small></span><span className="tag">{item.exchange || exchange}</span></button>) : <p>No matching stock in starter list.</p>}</div>}
        <div className="watch-list">{items.map(item => <div className="watch-row workspace-watch-row" key={item.id}>
          <button className="watch-row-main" onClick={() => onChoose(item.exchange === "BSE" ? `${item.symbol}.BO` : item.symbol)}><span className="stock-avatar">{item.symbol.slice(0,2)}</span><span><b>{item.symbol}</b><small>{item.exchange} · Equity</small></span></button>
          <button className="workspace-icon-button danger" aria-label={`Remove ${item.symbol}`} title="Remove stock" onClick={() => removeItem(item)} disabled={busy}><Trash2 size={14}/></button>
        </div>)}</div>
        {!items.length && <div className="workspace-empty">No stocks saved in this list yet. Search above to add one.</div>}
      </>}
      {tab === "portfolios" && <>
        <form className="workspace-form" onSubmit={createPortfolio}>
          <label>Portfolio name<input value={newPortfolioName} onChange={e => setNewPortfolioName(e.target.value)} placeholder="e.g. Long-term paper portfolio" maxLength={60} required/></label>
          <label>Starting capital (INR)<input type="number" min="0.01" step="0.01" value={initialCapital} onChange={e => setInitialCapital(e.target.value)} required/></label>
          <button className="workspace-primary" disabled={busy}><Plus size={14}/> Create portfolio</button>
        </form>
        <div className="portfolio-list">{portfolios.map(portfolio => <article className="portfolio-row" key={portfolio.id}>
          <div><b>{portfolio.name}</b><small>Paper trading · {portfolio.currency}</small></div>
          <strong>{money(portfolio.initial_capital)}</strong>
        </article>)}</div>
        {!portfolios.length && <div className="workspace-empty">No portfolios yet.</div>}
        <p className="workspace-footnote">Starting capital is fixed after creation. Orders and holdings will be added in the paper-trading module.</p>
      </>}
      {tab === "profile" && <>
        <form className="workspace-form" onSubmit={saveProfile}>
          <label>Email address<input value={session.user.email || ""} disabled readOnly/></label>
          <label>Display name<input value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={80} required/></label>
          <label>Account role<input value={profile?.role || "USER"} disabled readOnly/></label>
          <button className="workspace-primary" disabled={busy}><Save size={14}/> Save profile</button>
        </form>
        <p className="workspace-footnote">Your email is managed by Supabase Auth. Role changes are restricted to trusted administrators.</p>
      </>}
    </>}
  </section>;
}
