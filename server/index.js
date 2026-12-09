import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const port = Number(process.env.PORT || 4000);
const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(root, '../dist');
const upstream = 'https://query1.finance.yahoo.com';
const cache = new Map();
const inflight = new Map();

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

function ttlFor(pathname, interval) {
  if (pathname.includes('/chart/')) {
    return ['1m', '2m', '5m', '15m', '30m', '60m', '90m'].includes(interval) ? 12000 : 180000;
  }
  return 60000;
}

app.get('/api/yahoo/*', async (req, res) => {
  const upstreamPath = req.originalUrl.replace(/^\/api\/yahoo/, '');
  if (!/^\/v8\/finance\/chart\//.test(upstreamPath) &&
      !/^\/v1\/finance\/search(?:\?|$)/.test(upstreamPath) &&
      !/^\/v7\/finance\/quote(?:\?|$)/.test(upstreamPath)) {
    return res.status(404).json({ error: 'Yahoo endpoint is not enabled.' });
  }

  let parsed;
  try { parsed = new URL(upstreamPath, upstream); }
  catch { return res.status(400).json({ error: 'Invalid market-data request.' }); }

  const symbol = parsed.pathname.split('/').at(-1);
  if (parsed.pathname.includes('/chart/') &&
      !/^(?:[A-Z0-9.^_-]+\.(?:NS|BO)|\^[A-Z0-9_-]+)$/.test(decodeURIComponent(symbol))) {
    return res.status(400).json({ error: 'Only NSE and BSE symbols are supported.' });
  }

  const key = parsed.toString();
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return res.status(cached.status).json(cached.body);

  try {
    let pending = inflight.get(key);
    if (!pending) {
      pending = fetch(key, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36',
          'Accept': 'application/json,text/plain,*/*',
        },
        signal: AbortSignal.timeout(15000),
      }).then(async (response) => {
        const raw = await response.text();
        let body;
        try { body = raw ? JSON.parse(raw) : null; }
        catch { body = { error: 'Yahoo Finance returned a non-JSON response.' }; }
        const result = { status: response.status, body };
        if (response.ok) cache.set(key, { ...result, expiresAt: Date.now() + ttlFor(parsed.pathname, parsed.searchParams.get('interval')) });
        return result;
      }).finally(() => inflight.delete(key));
      inflight.set(key, pending);
    }
    const result = await pending;
    return res.status(result.status).json(result.body);
  } catch (error) {
    return res.status(502).json({ error: 'Market data provider unavailable.', detail: error.message });
  }
});

app.get('/health', (_req, res) => res.json({ ok: true, service: 'stocklab-india' }));
app.use(express.static(dist, { index: false, maxAge: '1h' }));
app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html'), (error) => {
  if (error) res.status(503).send('StockLab frontend is not built yet. Run npm run build.');
}));

app.listen(port, () => console.log(`StockLab India listening on port ${port}`));