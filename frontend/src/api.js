const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export async function searchStocks(query = "") {
  const response = await fetch(`${API_BASE_URL}/api/stocks/search?q=${encodeURIComponent(query)}`);
  if (!response.ok) throw new Error("Unable to search stocks");
  const payload = await response.json();
  return payload.results;
}

export async function getStockHistory(symbol, period = "6mo", interval = "1d") {
  const response = await fetch(
    `${API_BASE_URL}/api/stocks/${encodeURIComponent(symbol)}/history?period=${period}&interval=${interval}`
  );
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.detail || "Unable to load stock history");
  return payload;
}
