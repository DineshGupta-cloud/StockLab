const VITE_ENV = import.meta.env || {};
const API_BASE_URL = (
  VITE_ENV.VITE_API_BASE_URL ||
  (VITE_ENV.PROD ? "https://stocklab-api.onrender.com" : "")
).replace(/\/$/, "");

async function readApiResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error(
      `Market API returned a non-JSON response (HTTP ${response.status}). Check the Render API deployment and VITE_API_BASE_URL.`
    );
  }
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.detail || `Market API request failed (HTTP ${response.status}).`);
  }
  return payload;
}

// Curated NSE starter universe for discovery. This is a symbol/name catalogue,
// not a live quote feed or a complete exchange listing.
export const STARTER_STOCKS = [
  { symbol: "RELIANCE", name: "Reliance Industries", exchange: "NSE", sector: "Energy", aliases: ["ril"] },
  { symbol: "TCS", name: "Tata Consultancy Services", exchange: "NSE", sector: "IT", aliases: ["tata consultancy"] },
  { symbol: "HDFCBANK", name: "HDFC Bank", exchange: "NSE", sector: "Banking", aliases: ["hdfc"] },
  { symbol: "ICICIBANK", name: "ICICI Bank", exchange: "NSE", sector: "Banking" },
  { symbol: "INFY", name: "Infosys", exchange: "NSE", sector: "IT" },
  { symbol: "ITC", name: "ITC", exchange: "NSE", sector: "FMCG" },
  { symbol: "SBIN", name: "State Bank of India", exchange: "NSE", sector: "Banking", aliases: ["sbi"] },
  { symbol: "BHARTIARTL", name: "Bharti Airtel", exchange: "NSE", sector: "Telecom", aliases: ["airtel"] },
  { symbol: "LT", name: "Larsen & Toubro", exchange: "NSE", sector: "Industrials", aliases: ["larsen"] },
  { symbol: "AXISBANK", name: "Axis Bank", exchange: "NSE", sector: "Banking" },
  { symbol: "WIPRO", name: "Wipro", exchange: "NSE", sector: "IT" },
  { symbol: "TATAMOTORS", name: "Tata Motors", exchange: "NSE", sector: "Auto" },
  { symbol: "MARUTI", name: "Maruti Suzuki India", exchange: "NSE", sector: "Auto", aliases: ["maruti suzuki"] },
  { symbol: "SUNPHARMA", name: "Sun Pharmaceutical Industries", exchange: "NSE", sector: "Healthcare", aliases: ["sun pharma"] },
  { symbol: "ONGC", name: "Oil and Natural Gas Corporation", exchange: "NSE", sector: "Energy" },
  { symbol: "ADANIENT", name: "Adani Enterprises", exchange: "NSE", sector: "Industrials" },
  { symbol: "ADANIPORTS", name: "Adani Ports and SEZ", exchange: "NSE", sector: "Industrials" },
  { symbol: "ASIANPAINT", name: "Asian Paints", exchange: "NSE", sector: "Consumer" },
  { symbol: "BAJFINANCE", name: "Bajaj Finance", exchange: "NSE", sector: "Financials" },
  { symbol: "BAJAJFINSV", name: "Bajaj Finserv", exchange: "NSE", sector: "Financials" },
  { symbol: "BEL", name: "Bharat Electronics", exchange: "NSE", sector: "Industrials" },
  { symbol: "CIPLA", name: "Cipla", exchange: "NSE", sector: "Healthcare" },
  { symbol: "COALINDIA", name: "Coal India", exchange: "NSE", sector: "Energy" },
  { symbol: "EICHERMOT", name: "Eicher Motors", exchange: "NSE", sector: "Auto" },
  { symbol: "GRASIM", name: "Grasim Industries", exchange: "NSE", sector: "Industrials" },
  { symbol: "HCLTECH", name: "HCL Technologies", exchange: "NSE", sector: "IT" },
  { symbol: "HINDALCO", name: "Hindalco Industries", exchange: "NSE", sector: "Metals" },
  { symbol: "HINDUNILVR", name: "Hindustan Unilever", exchange: "NSE", sector: "FMCG", aliases: ["hul"] },
  { symbol: "INDUSINDBK", name: "IndusInd Bank", exchange: "NSE", sector: "Banking" },
  { symbol: "JSWSTEEL", name: "JSW Steel", exchange: "NSE", sector: "Metals" },
  { symbol: "KOTAKBANK", name: "Kotak Mahindra Bank", exchange: "NSE", sector: "Banking", aliases: ["kotak"] },
  { symbol: "NTPC", name: "NTPC", exchange: "NSE", sector: "Energy" },
  { symbol: "POWERGRID", name: "Power Grid Corporation of India", exchange: "NSE", sector: "Energy", aliases: ["power grid"] },
  { symbol: "TATACONSUM", name: "Tata Consumer Products", exchange: "NSE", sector: "FMCG" },
  { symbol: "TECHM", name: "Tech Mahindra", exchange: "NSE", sector: "IT" },
  { symbol: "TITAN", name: "Titan Company", exchange: "NSE", sector: "Consumer" },
  { symbol: "ULTRACEMCO", name: "UltraTech Cement", exchange: "NSE", sector: "Materials" }
];

const POPULAR_SYMBOLS = ["RELIANCE", "TCS", "HDFCBANK", "ICICIBANK", "INFY", "SBIN", "BHARTIARTL", "ITC"];
export const STOCK_CATEGORIES = ["Popular", "Banking", "IT", "Auto", "Energy", "Large cap"];

function rankMatch(stock, query) {
  const symbol = stock.symbol.toLowerCase();
  const name = stock.name.toLowerCase();
  const aliases = (stock.aliases || []).map(alias => alias.toLowerCase());
  if (symbol === query || name === query || aliases.includes(query)) return 0;
  if (symbol.startsWith(query) || name.startsWith(query) || aliases.some(alias => alias.startsWith(query))) return 1;
  if (symbol.includes(query) || name.includes(query) || aliases.some(alias => alias.includes(query))) return 2;
  return 3;
}

export function getPopularStocks() {
  return POPULAR_SYMBOLS.map(symbol => STARTER_STOCKS.find(stock => stock.symbol === symbol)).filter(Boolean);
}

export function getStocksByCategory(category = "Popular") {
  if (category === "Popular") return getPopularStocks();
  if (category === "Large cap") return STARTER_STOCKS.slice(0, 15);
  return STARTER_STOCKS.filter(stock => stock.sector === category);
}

export function getRecentStocks(symbols = []) {
  return symbols.map(symbol => STARTER_STOCKS.find(stock => stock.symbol === symbol)).filter(Boolean);
}

export async function searchStocks(query = "") {
  // Discovery is local-first and remains usable when the Render API is cold or down.
  const normalized = query.trim().toLowerCase();
  if (!normalized) return getPopularStocks();
  return STARTER_STOCKS
    .map(stock => ({ stock, rank: rankMatch(stock, normalized) }))
    .filter(item => item.rank < 3)
    .sort((a, b) => a.rank - b.rank || a.stock.symbol.localeCompare(b.stock.symbol))
    .slice(0, 12)
    .map(item => item.stock);
}

export async function getMarketOverview() {
  const response = await fetch(`${API_BASE_URL}/api/market/overview`, {
    signal: AbortSignal.timeout(45000)
  });
  return readApiResponse(response);
}

export async function getStockRecommendations() {
  const response = await fetch(`${API_BASE_URL}/api/stocks/recommendations`, {
    signal: AbortSignal.timeout(60000)
  });
  return readApiResponse(response);
}

export async function getStockHistory(symbol, period = "6mo", interval = "1d") {
  const response = await fetch(
    `${API_BASE_URL}/api/stocks/${encodeURIComponent(symbol)}/history?period=${period}&interval=${interval}`,
    { signal: AbortSignal.timeout(12000) }
  );
  return readApiResponse(response);
}
