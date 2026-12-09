import test from "node:test";
import assert from "node:assert/strict";
import { getPopularStocks, getRecentStocks, getStocksByCategory, searchStocks, STARTER_STOCKS } from "../src/api.js";

test("local stock catalogue includes a useful Indian equity universe", () => {
  assert.ok(STARTER_STOCKS.length >= 30);
  assert.ok(STARTER_STOCKS.every(stock => stock.symbol && stock.name && stock.exchange === "NSE"));
});

test("popular stocks are available without a market API", () => {
  const popular = getPopularStocks();
  assert.ok(popular.length >= 5);
  assert.ok(popular.some(stock => stock.symbol === "RELIANCE"));
  assert.ok(popular.some(stock => stock.symbol === "TCS"));
});

test("search matches symbols and company names without case sensitivity", async () => {
  assert.equal((await searchStocks("tcs"))[0].symbol, "TCS");
  assert.ok((await searchStocks("hdfc")).some(stock => stock.symbol === "HDFCBANK"));
  assert.ok((await searchStocks("Reliance")).some(stock => stock.symbol === "RELIANCE"));
  assert.ok((await searchStocks("Tata Consultancy")).some(stock => stock.symbol === "TCS"));
});

test("search ranks exact symbol matches before partial matches", async () => {
  const results = await searchStocks("TCS");
  assert.equal(results[0].symbol, "TCS");
});

test("sector filters return stocks from the selected sector", () => {
  assert.ok(getStocksByCategory("Banking").length >= 4);
  assert.ok(getStocksByCategory("IT").some(stock => stock.symbol === "INFY"));
  assert.ok(getStocksByCategory("Auto").every(stock => stock.sector === "Auto"));
  assert.ok(getStocksByCategory("Energy").every(stock => stock.sector === "Energy"));
});

test("recent stock lookup ignores unknown symbols and preserves requested order", () => {
  const recent = getRecentStocks(["INFY", "UNKNOWN", "TCS"]);
  assert.deepEqual(recent.map(stock => stock.symbol), ["INFY", "TCS"]);
});

test("empty search returns the popular discovery list", async () => {
  assert.deepEqual(await searchStocks(""), getPopularStocks());
});
