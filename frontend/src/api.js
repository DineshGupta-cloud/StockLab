const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? "https://stocklab-api.onrender.com" : "")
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

const STARTER_STOCKS = [
  { symbol: "RELIANCE", name: "Reliance Industries", exchange: "NSE" },
  { symbol: "TCS", name: "Tata Consultancy Services", exchange: "NSE" },
  { symbol: "HDFCBANK", name: "HDFC Bank", exchange: "NSE" },
  { symbol: "ICICIBANK", name: "ICICI Bank", exchange: "NSE" },
  { symbol: "INFY", name: "Infosys", exchange: "NSE" },
  { symbol: "ITC", name: "ITC", exchange: "NSE" },
  { symbol: "SBIN", name: "State Bank of India", exchange: "NSE" },
  { symbol: "BHARTIARTL", name: "Bharti Airtel", exchange: "NSE" },
  { symbol: "LT", name: "Larsen & Toubro", exchange: "NSE" },
  { symbol: "AXISBANK", name: "Axis Bank", exchange: "NSE" },
  { symbol: "WIPRO", name: "Wipro", exchange: "NSE" },
  { symbol: "TATAMOTORS", name: "Tata Motors", exchange: "NSE" },
  { symbol: "MARUTI", name: "Maruti Suzuki", exchange: "NSE" },
  { symbol: "SUNPHARMA", name: "Sun Pharmaceutical", exchange: "NSE" },
  { symbol: "ONGC", name: "Oil and Natural Gas Corporation", exchange: "NSE" }
];

export async function searchStocks(query = "") {
  try {
    const response = await fetch(`${API_BASE_URL}/api/stocks/search?q=${encodeURIComponent(query)}`);
    const payload = await readApiResponse(response);
    return payload.results;
  } catch {
    const normalized = query.trim().toLowerCase();
    return STARTER_STOCKS.filter(stock =>
      !normalized || stock.symbol.toLowerCase().includes(normalized) || stock.name.toLowerCase().includes(normalized)
    ).slice(0, 15);
  }
}

export async function getStockHistory(symbol, period = "6mo", interval = "1d") {
  const response = await fetch(
    `${API_BASE_URL}/api/stocks/${encodeURIComponent(symbol)}/history?period=${period}&interval=${interval}`
  );
  return readApiResponse(response);
}
