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

export async function searchStocks(query = "") {
  const response = await fetch(`${API_BASE_URL}/api/stocks/search?q=${encodeURIComponent(query)}`);
  const payload = await readApiResponse(response);
  return payload.results;
}

export async function getStockHistory(symbol, period = "6mo", interval = "1d") {
  const response = await fetch(
    `${API_BASE_URL}/api/stocks/${encodeURIComponent(symbol)}/history?period=${period}&interval=${interval}`
  );
  return readApiResponse(response);
}
