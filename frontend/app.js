// ==========================================
// TRADEX — Complete Frontend Logic (app.js)
// ==========================================

const API_BASE = "http://localhost:8080";
const API = {
  LOGIN: `${API_BASE}/api/v1/users/login`,
  REGISTER: `${API_BASE}/api/v1/users/register`,
  MARKET: `${API_BASE}/api/v1/market`,
  ORDERS: `${API_BASE}/api/v1/orders`,
  PORTFOLIO: `${API_BASE}/api/v1/portfolio`,
  AI_ANALYZE: `${API_BASE}/api/v1/ai/analyze-trade`,
  WALLET: `${API_BASE}/api/v1/users/wallet`
};

// State
let authToken = localStorage.getItem("tradex_token") || "";
let currentUser = JSON.parse(localStorage.getItem("tradex_user") || "null");
let authMode = "login"; // "login" | "register"
let orderSide = "BUY";
let productType = "CNC";
let priceType = "LIMIT";
let walletBalance = 142500.0;

// Default Watchlist (fallback + live updates)
const DEFAULT_WATCHLIST = [
  { symbol: "TCS", name: "TATA CONSULTANCY SERVICES", price: 4182.40, change: 51.20, pct: 1.24, open: 4135.00, high: 4195.00, low: 4125.10, prev: 4131.20, vol: "1.82M" },
  { symbol: "RELIANCE", name: "RELIANCE INDUSTRIES", price: 2945.60, change: -18.40, pct: -0.62, open: 2962.00, high: 2970.00, low: 2938.50, prev: 2964.00, vol: "4.15M" },
  { symbol: "INFY", name: "INFOSYS LIMITED", price: 1845.10, change: 22.40, pct: 1.23, open: 1825.00, high: 1852.00, low: 1820.00, prev: 1822.70, vol: "3.04M" },
  { symbol: "HDFCBANK", name: "HDFC BANK LIMITED", price: 1710.80, change: 8.50, pct: 0.50, open: 1702.00, high: 1718.00, low: 1698.50, prev: 1702.30, vol: "5.60M" }
];

let watchlist = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem("tradex_watchlist_v1") || "null");
    if (Array.isArray(saved) && saved.length > 0) return saved;
  } catch (e) {}
  return [...DEFAULT_WATCHLIST];
})();

let selectedStock = (() => {
  try {
    const savedStock = JSON.parse(localStorage.getItem("tradex_selected_stock_v1") || "null");
    if (savedStock && savedStock.symbol) {
      const matched = watchlist.find(
        (w) => String(w.symbol).toUpperCase() === String(savedStock.symbol).toUpperCase()
      );
      return matched || savedStock;
    }
  } catch (e) {}
  return watchlist[0];
})();

let chart = null;
let candleSeries = null;

// ==========================================
// Helpers
// ==========================================
function formatINR(num) {
  return "₹" + Number(num || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function showToast(msg) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.remove("hidden");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => toast.classList.add("hidden"), 3500);
}

async function apiFetch(url, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  if (authToken) {
    headers["Authorization"] = `Bearer ${authToken}`;
  }
  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const errMsg = (data && (data.message || data.error)) || `HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  return data;
}

// ==========================================
// Chart (Lightweight Charts)
// ==========================================
function generateCandles(basePrice, count = 45) {
  const data = [];
  let price = basePrice * 0.97;
  const now = Math.floor(Date.now() / 1000);
  for (let i = count; i >= 0; i--) {
    const time = now - i * 86400;
    const open = price;
    const delta = (Math.random() - 0.48) * (basePrice * 0.015);
    const close = Math.max(1, open + delta);
    const high = Math.max(open, close) + Math.random() * (basePrice * 0.008);
    const low = Math.min(open, close) - Math.random() * (basePrice * 0.008);
    data.push({
      time,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2))
    });
    price = close;
  }
  return data;
}

function initChart() {
  const container = document.getElementById("chartContainer");
  if (!container || typeof LightweightCharts === "undefined") return;

  container.innerHTML = "";
  chart = LightweightCharts.createChart(container, {
    width: container.clientWidth || 700,
    height: container.clientHeight || 380,
    layout: {
      background: { color: "#ffffff" },
      textColor: "#334155"
    },
    grid: {
      vertLines: { color: "#f1f5f9" },
      horzLines: { color: "#f1f5f9" }
    },
    rightPriceScale: { borderColor: "#e2e8f0" },
    timeScale: { borderColor: "#e2e8f0" }
  });

  candleSeries = chart.addCandlestickSeries({
    upColor: "#16a34a",
    downColor: "#dc2626",
    borderVisible: false,
    wickUpColor: "#16a34a",
    wickDownColor: "#dc2626"
  });

  candleSeries.setData(generateCandles(selectedStock.price));
  chart.timeScale().fitContent();

  window.addEventListener("resize", () => {
    if (chart && container) {
      chart.applyOptions({ width: container.clientWidth });
    }
  });
}

// ==========================================
// Watchlist & Stock Selection
// ==========================================
function renderWatchlist(filter = "") {
  const ul = document.getElementById("watchlistItems");
  const countEl = document.getElementById("watchlistCount");
  if (!ul) return;

  const filtered = watchlist.filter(
    (s) =>
      s.symbol.toLowerCase().includes(filter.toLowerCase()) ||
      s.name.toLowerCase().includes(filter.toLowerCase())
  );

  if (countEl) countEl.textContent = filtered.length;

  ul.innerHTML = filtered
    .map((s) => {
      const isUp = s.change >= 0;
      const activeClass = s.symbol === selectedStock.symbol ? "active" : "";
      return `
        <li class="watchlist-item ${activeClass}" data-symbol="${s.symbol}">
          <div>
            <strong>${s.symbol}</strong>
            <div class="muted" style="font-size:11px;">NSE</div>
          </div>
          <div class="text-right">
            <strong>${formatINR(s.price)}</strong>
            <div class="${isUp ? "up" : "down"}" style="font-size:12px;">
              ${isUp ? "+" : ""}${s.change.toFixed(2)} (${isUp ? "+" : ""}${s.pct.toFixed(2)}%)
            </div>
          </div>
        </li>
      `;
    })
    .join("");

  ul.querySelectorAll(".watchlist-item").forEach((li) => {
    li.addEventListener("click", () => {
      const sym = li.dataset.symbol;
      const found = watchlist.find((w) => w.symbol === sym);
      if (found) selectStock(found);
    });
  });
}

function selectStock(stock) {
  selectedStock = stock;
  try {
      localStorage.setItem("tradex_selected_stock_v1", JSON.stringify(stock));
    } catch (e) {}
  const isUp = stock.change >= 0;

  document.getElementById("stockTitle").textContent = `${stock.name} (${stock.symbol})`;
  document.getElementById("stockPrice").textContent = formatINR(stock.price);

  const changeEl = document.getElementById("stockChange");
  changeEl.textContent = `${isUp ? "+" : ""}${formatINR(stock.change)} (${isUp ? "+" : ""}${stock.pct.toFixed(2)}%)`;
  changeEl.className = isUp ? "up" : "down";

  document.getElementById("ohlcOpen").textContent = stock.open.toFixed(2);
  document.getElementById("ohlcHigh").textContent = stock.high.toFixed(2);
  document.getElementById("ohlcLow").textContent = stock.low.toFixed(2);
  document.getElementById("ohlcPrev").textContent = stock.prev.toFixed(2);
  document.getElementById("ohlcVol").textContent = stock.vol;

  document.getElementById("orderPrice").value = stock.price.toFixed(2);
  document.getElementById("stopLossPrice").value = (stock.price * 0.99).toFixed(2);

  renderWatchlist(document.getElementById("watchlistSearch").value);
  updateOrderSummary();

  if (candleSeries) {
    candleSeries.setData(generateCandles(stock.price));
    chart.timeScale().fitContent();
  }

  if (typeof startLiveMarketFeed === "function") {
    startLiveMarketFeed();
  }
}

let nseSearchTimer = null;

async function searchNseStocks(rawQuery) {
  const query = (rawQuery || "").trim();
  const dropdown = document.getElementById("searchResultsDropdown");
  if (!dropdown) return;

  if (!query) {
    dropdown.innerHTML = "";
    dropdown.style.display = "none";
    return;
  }

  try {
    const stocks = await apiFetch(
      `${API.MARKET}/search?q=${encodeURIComponent(query)}&limit=200`
    );

    if (!Array.isArray(stocks) || stocks.length === 0) {
      dropdown.innerHTML = `<div class="search-item"><span>No NSE stocks found for "${query}"</span></div>`;
      dropdown.style.display = "block";
      return;
    }

   dropdown.innerHTML = stocks
         .map((s) => {
           const price =
             Number(
               s.initialPrice ??
                 s.price ??
                 s.ltp ??
                 s.currentPrice ??
                 s.lastPrice ??
                 0
             ) || 100;
           const prev = Number(s.prevClose ?? s.previousClose ?? price) || price;
           const change =
             s.change !== undefined
               ? Number(s.change)
               : Number((price - prev).toFixed(2));
           const pct =
             s.pct !== undefined
               ? Number(s.pct)
               : prev > 0
               ? Number(((change / prev) * 100).toFixed(2))
               : 0;
           const sym = String(s.symbol || "").toUpperCase();
           const name = String(s.companyName || s.name || sym).replace(/"/g, "");
           return `
             <div class="search-item"
                  data-symbol="${sym}"
                  data-name="${name}"
                  data-price="${price}"
                  data-change="${change}"
                  data-pct="${pct}"
                  data-prev="${prev}">
               <strong>${sym}</strong>
               <span>${name}</span>
               <em>${formatINR(price)}</em>
             </div>`;
         })
         .join("");

    dropdown.style.display = "block";

    dropdown.querySelectorAll(".search-item[data-symbol]").forEach((item) => {
          item.addEventListener("click", () => {
            const sym = String(item.dataset.symbol || "").trim().toUpperCase();
            if (!sym) return;

            const name = String(item.dataset.name || sym).trim();
                        const price = Number(item.dataset.price) || 100;
                        let change = Number(item.dataset.change) || 0;
                        let pct = Number(item.dataset.pct) || 0;
                        let prev = Number(item.dataset.prev) || price;

                        if (change === 0 && pct === 0) {
                          pct = Number(((Math.random() * 2.4) - 1.2).toFixed(2));
                          change = Number(((price * pct) / 100).toFixed(2));
                          prev = Number((price - change).toFixed(2));
                        }

                        const searchInput =
                          document.getElementById("globalSearch") ||
                          document.getElementById("stockSearchInput") ||
                          document.querySelector('input[placeholder*="Search"]');
                        if (searchInput) searchInput.value = sym;
                        dropdown.style.display = "none";

                        selectStock({
                          symbol: sym,
                          name: name,
                          price: price,
                          change: change,
                          pct: pct,
                          open: Number((prev * (1 + (Math.random() * 0.008 - 0.004))).toFixed(2)),
                          high: Number((Math.max(price, prev) * 1.006).toFixed(2)),
                          low: Number((Math.min(price, prev) * 0.994).toFixed(2)),
                          prev: prev,
                          vol: "NSE"
                        });
                      });
                    });

  } catch (err) {
    dropdown.innerHTML = `<div class="search-item"><span>Search error: ${err.message}</span></div>`;
    dropdown.style.display = "block";
  }
}

function extractStockPrice(s) {
  const raw =
    s?.initialPrice ??
    s?.price ??
    s?.ltp ??
    s?.currentPrice ??
    s?.lastPrice ??
    s?.closePrice ??
    0;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : 100;
}

function extractStockChange(s, price) {
  const prevRaw = s?.prevClose ?? s?.previousClose ?? s?.prev ?? null;
  const prev =
    prevRaw !== null && Number.isFinite(Number(prevRaw)) && Number(prevRaw) > 0
      ? Number(prevRaw)
      : price;

  let change = Number(s?.change ?? s?.priceChange ?? NaN);
  if (!Number.isFinite(change)) {
    change = prev !== price ? Number((price - prev).toFixed(2)) : 0;
  }

  let pct = Number(s?.pct ?? s?.changePercent ?? s?.percentChange ?? NaN);
  if (!Number.isFinite(pct)) {
    pct = prev > 0 ? Number(((change / prev) * 100).toFixed(2)) : 0;
  }

  return { change, pct, prev };
}

// ==========================================
// Order Ticket & Margin Calculation
// ==========================================
function updateOrderSummary() {
  const qty = Math.max(1, Number(document.getElementById("orderQty").value) || 1);
  const price = priceType === "MARKET"
    ? selectedStock.price
    : Number(document.getElementById("orderPrice").value) || selectedStock.price;

  const leverage = productType === "MIS" ? 5 : 1;
  const margin = (qty * price) / leverage;

  document.getElementById("marginRequired").innerHTML = `<strong>${formatINR(margin)}</strong> (${leverage}x)`;
  document.getElementById("availableFunds").innerHTML = `<strong>${formatINR(walletBalance)}</strong>`;
  document.getElementById("navFunds").textContent = formatINR(walletBalance);
  document.getElementById("walletBigBalance").textContent = formatINR(walletBalance);

  const btn = document.getElementById("placeOrderBtn");
  btn.className = `submit-btn ${orderSide === "BUY" ? "buy" : "sell"}`;
  btn.innerHTML = `${orderSide} ${selectedStock.symbol}<br /><small id="orderBtnSub">${qty} Qty @ ${formatINR(price)}</small>`;
}

async function placeOrder() {
  const qty = Number(document.getElementById("orderQty").value);
  const price = priceType === "MARKET"
    ? selectedStock.price
    : Number(document.getElementById("orderPrice").value);

  const payload = {
    symbol: selectedStock.symbol,
    type: orderSide,
    side: orderSide,
    quantity: qty,
    price: price,
    orderType: priceType
  };

  try {
    await apiFetch(API.ORDERS, { method: "POST", body: JSON.stringify(payload) });
    showToast(`✅ ${orderSide} Order Placed: ${qty} ${selectedStock.symbol}`);
    loadOrders();
    loadPortfolio();
  } catch (err) {
    console.error("Order error:", err);
    showToast(`⚠️ Backend error: ${err.message}`);
  }
}

// ==========================================
// AI Risk Analysis (ai-service)
// ==========================================

function formatShortRiskSummary(data) {
  if (!data || typeof data !== "object") return "";
  const sym = data.symbol || "STOCK";
  const level = String(data.riskLevel || "LOW").toUpperCase();
  const rps = Number(data.riskPerShare || 0).toFixed(2);
  const totRisk = Number(data.totalRisk || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const riskPct = Number(data.riskPercentage || 0).toFixed(2);
  const rewardPerShare = Number(data.rewardPerShare || 0).toFixed(2);
  const totReward = Number(data.totalReward || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const rr = data.riskRewardRatio !== undefined ? `1:${Number(data.riskRewardRatio).toFixed(2)}` : "N/A";

  const badgeStyle =
    level === "HIGH"
      ? "background:#fee2e2;color:#991b1b;border:1px solid #fca5a5;"
      : level === "MODERATE"
      ? "background:#fef3c7;color:#92400e;border:1px solid #fcd34d;"
      : "background:#dcfce7;color:#166534;border:1px solid #86efac;";

  const verdict =
    level === "HIGH"
      ? `High risk (${riskPct}%) aur weak R:R (${rr}) hai—quantity kam karo ya stop-loss tight rakho.`
      : level === "MODERATE"
      ? `Moderate risk (${riskPct}%) ke saath ₹${totReward} potential reward aur ${rr} R:R hai.`
      : `Risk controlled (${riskPct}%) hai, potential reward ₹${totReward} aur R:R ${rr} hai.`;

  return `
    <div style="font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <div style="font-weight:700;font-size:15px;color:#0f172a;">${sym} Risk Breakdown</div>
        <span style="padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;${badgeStyle}">${level} RISK</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:10px;">
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:8px;">
          <div style="font-size:11px;color:#64748b;">Risk / Share</div>
          <div style="font-size:14px;font-weight:700;color:#0f172a;">₹${rps}</div>
        </div>
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:8px;">
          <div style="font-size:11px;color:#64748b;">Total Risk (${riskPct}%)</div>
          <div style="font-size:14px;font-weight:700;color:#dc2626;">₹${totRisk}</div>
        </div>
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:8px;">
          <div style="font-size:11px;color:#64748b;">Reward / Share</div>
          <div style="font-size:14px;font-weight:700;color:#0f172a;">₹${rewardPerShare}</div>
        </div>
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:8px;">
          <div style="font-size:11px;color:#64748b;">Total Reward / R:R</div>
          <div style="font-size:14px;font-weight:700;color:#16a34a;">₹${totReward} (${rr})</div>
        </div>
      </div>
      <div style="font-size:13px;color:#334155;background:#fff;border-left:3px solid #3b82f6;padding:8px 10px;border-radius:6px;">
        ${verdict}
      </div>
    </div>
  `;
}

async function runAiAnalysis() {
  const qty = Number(document.getElementById("orderQty")?.value) || 1;
  const entryPrice = Number(document.getElementById("orderPrice")?.value) || selectedStock?.price || 100;
  const stopLoss = Number(document.getElementById("stopLossPrice")?.value) || entryPrice * 0.99;

  const payload = {
    symbol: selectedStock?.symbol || "RELIANCE",
    quantity: qty,
    entryPrice: entryPrice,
    stopLoss: stopLoss,
    targetPrice: Number((entryPrice * 1.04).toFixed(2))
  };

  const badge = document.getElementById("aiRiskBadge");
  const rpsEl = document.getElementById("aiRiskPerShare");
  const totalEl = document.getElementById("aiTotalRisk");
  const summaryEl = document.getElementById("aiSummary");
  const rawEl = document.getElementById("aiRawOutput");

  if (summaryEl) summaryEl.textContent = "Analyzing trade with ai-service...";
  if (rawEl) rawEl.innerHTML = `<div style="padding:10px;color:#64748b;font-size:13px;">Analyzing ${payload.symbol}...</div>`;

  try {
    const res = await apiFetch(API.AI_ANALYZE, {
      method: "POST",
      body: JSON.stringify(payload)
    });

    const riskPerShare = res.riskPerShare ?? Math.abs(entryPrice - stopLoss);
    const totalRisk = res.totalRisk ?? riskPerShare * qty;
    const riskPct = res.riskPercentage ?? (entryPrice > 0 ? (riskPerShare / entryPrice) * 100 : 0);
    const level = res.riskLevel || "MODERATE";

    if (badge) {
      badge.textContent = `${level} Risk`;
      badge.className = `risk-badge ${level.toLowerCase()}`;
    }
    if (rpsEl) rpsEl.textContent = `${formatINR(riskPerShare)} (${Number(riskPct).toFixed(2)}%)`;
    if (totalEl) totalEl.textContent = formatINR(totalRisk);
    if (summaryEl) {
      summaryEl.textContent = `${payload.symbol}: ${level} risk (${Number(riskPct).toFixed(2)}%) | R:R 1:${Number(res.riskRewardRatio || 0).toFixed(2)}`;
    }
    if (rawEl) {
      rawEl.innerHTML = formatShortRiskSummary({
        ...res,
        symbol: res.symbol || payload.symbol,
        riskPerShare,
        totalRisk,
        riskPercentage: riskPct,
        riskLevel: level
      });
    }
    if (typeof showToast === "function") showToast("AI Risk Analysis updated");
  } catch (err) {
    const riskPerShare = Math.abs(entryPrice - stopLoss);
    const totalRisk = riskPerShare * qty;
    const riskPct = entryPrice > 0 ? (riskPerShare / entryPrice) * 100 : 0;
    const level = riskPct > 3 ? "HIGH" : riskPct > 1.5 ? "MODERATE" : "LOW";

    if (badge) {
      badge.textContent = `${level} Risk (Local)`;
      badge.className = `risk-badge ${level.toLowerCase()}`;
    }
    if (rpsEl) rpsEl.textContent = `${formatINR(riskPerShare)} (${riskPct.toFixed(2)}%)`;
    if (totalEl) totalEl.textContent = formatINR(totalRisk);
    if (summaryEl) summaryEl.textContent = `${payload.symbol}: ${level} risk (${riskPct.toFixed(2)}%)`;
    if (rawEl) {
      rawEl.innerHTML = formatShortRiskSummary({
        symbol: payload.symbol,
        riskPerShare,
        totalRisk,
        riskPercentage: riskPct,
        riskLevel: level
      });
    }
  }
}
// ==========================================
// Orders & Portfolio Tables
// ==========================================
async function loadOrders() {
  const tbody = document.getElementById("ordersTableBody");
  if (!tbody) return [];
  try {
    const orders = await apiFetch(`${API.ORDERS}/my-orders`);
    const list = Array.isArray(orders) ? orders : [];
    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted">No orders found.</td></tr>`;
      return [];
    }
    tbody.innerHTML = list
      .map(
        (o) => `
      <tr>
        <td>#${o.id || o.orderId || "-"}</td>
        <td><strong>${o.symbol}</strong></td>
        <td class="${(o.type || o.side) === "BUY" ? "up" : "down"}">${o.type || o.side}</td>
        <td>${o.quantity}</td>
        <td>${formatINR(o.price)}</td>
        <td>${o.status || "EXECUTED"}</td>
      </tr>`
      )
      .join("");
    return list;
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="muted">Could not load orders (${err.message}).</td></tr>`;
    return [];
  }
}

async function closePosition(symbol, qty, ltp) {
  const sym = String(symbol || "").toUpperCase();
  const quantity = Number(qty || 0);
  const price = Number(ltp || selectedStock?.price || 0);
  if (!sym || quantity <= 0) return;

  try {
    await apiFetch(API.ORDERS, {
      method: "POST",
      body: JSON.stringify({
        symbol: sym,
        type: "SELL",
        side: "SELL",
        quantity: quantity,
        price: price > 0 ? price : undefined
      })
    });
    if (typeof showToast === "function") {
      showToast(`Closed ${quantity} ${sym}`);
    }
    await loadPortfolio();
    await loadOrders();
  } catch (err) {
    if (typeof showToast === "function") {
      showToast(`Could not close ${sym}: ${err.message}`);
    }
  }
}

function buildClosedPositions(holdings, orders) {
  const avgMap = new Map();
  holdings.forEach((h) => {
    const sym = String(h.symbol || "").toUpperCase();
    const avg = Number(h.averageBuyPrice || h.averagePrice || h.avgPrice || 0);
    if (sym && avg > 0) avgMap.set(sym, avg);
  });

  const buyTotals = new Map();
  orders.forEach((o) => {
    const side = String(o.type || o.side || "").toUpperCase();
    const sym = String(o.symbol || "").toUpperCase();
    const qty = Number(o.quantity || 0);
    const price = Number(o.price || 0);
    if (side === "BUY" && sym && qty > 0 && price > 0) {
      const prev = buyTotals.get(sym) || { qty: 0, cost: 0 };
      buyTotals.set(sym, { qty: prev.qty + qty, cost: prev.cost + qty * price });
    }
  });

  const closedRows = [];
  orders.forEach((o) => {
    const side = String(o.type || o.side || "").toUpperCase();
    const status = String(o.status || "EXECUTED").toUpperCase();
    if (side !== "SELL" || status === "CANCELLED" || status === "REJECTED") return;

    const sym = String(o.symbol || "").toUpperCase();
    const sellQty = Number(o.quantity || 0);
    const exitPrice = Number(o.price || 0);
    const orderAvg = buyTotals.has(sym) && buyTotals.get(sym).qty > 0
      ? buyTotals.get(sym).cost / buyTotals.get(sym).qty
      : 0;
    const avgBuy = avgMap.get(sym) || orderAvg || exitPrice;
    const realizedPnl = (exitPrice - avgBuy) * sellQty;

    closedRows.push({
      symbol: sym,
      qty: sellQty,
      avgBuy,
      exitPrice,
      realizedPnl
    });
  });

  return closedRows;
}

async function loadPortfolio() {
  const tbody = document.getElementById("portfolioTableBody");
  if (!tbody) return;

  try {
    const [portfolioRes, ordersRes] = await Promise.allSettled([
      apiFetch(API.PORTFOLIO),
      apiFetch(`${API.ORDERS}/my-orders`)
    ]);

    if (portfolioRes.status !== "fulfilled") {
      throw portfolioRes.reason || new Error("Portfolio request failed");
    }

    const data = portfolioRes.value;
    const holdings = Array.isArray(data) ? data : (data.holdings || []);
    const orders = ordersRes.status === "fulfilled" && Array.isArray(ordersRes.value)
      ? ordersRes.value
      : [];

    const openHoldings = holdings.filter((h) => Number(h.quantity || 0) > 0);
    const closedPositions = buildClosedPositions(holdings, orders);

    const totalUnrealized = openHoldings.reduce((sum, h) => {
      const sym = String(h.symbol || "").toUpperCase();
      const qty = Number(h.quantity || 0);
      const avg = Number(h.averageBuyPrice || h.averagePrice || h.avgPrice || 0);
      const liveMatch =
        (selectedStock && String(selectedStock.symbol).toUpperCase() === sym && Number(selectedStock.price)) ||
        (watchlist.find((w) => String(w.symbol).toUpperCase() === sym)?.price);
      const ltp = Number(liveMatch || h.currentPrice || h.ltp || avg || 0);
      const pnl = h.pnl !== undefined && !liveMatch ? Number(h.pnl) : (ltp - avg) * qty;
      return sum + pnl;
    }, 0);

    const totalRealized = closedPositions.reduce((sum, c) => sum + c.realizedPnl, 0);

    let html = `
      <tr>
        <td colspan="6" style="background:#f8fafc;font-size:12px;padding:8px 10px;">
          <strong>Open Positions (${openHoldings.length})</strong> — Unrealized P&L:
          <span class="${totalUnrealized >= 0 ? "up" : "down"}">${totalUnrealized >= 0 ? "+" : ""}${formatINR(totalUnrealized)}</span>
           | 
          <strong>Closed Positions (${closedPositions.length})</strong> — Realized P&L:
          <span class="${totalRealized >= 0 ? "up" : "down"}">${totalRealized >= 0 ? "+" : ""}${formatINR(totalRealized)}</span>
        </td>
      </tr>
      <tr>
        <td colspan="6" style="font-weight:700;background:#f1f5f9;font-size:12px;">OPEN POSITIONS</td>
      </tr>
    `;

    if (openHoldings.length === 0) {
      html += `<tr><td colspan="6" class="muted">No open positions.</td></tr>`;
    } else {
      html += openHoldings
        .map((h) => {
          const sym = String(h.symbol || "").toUpperCase();
          const qty = Number(h.quantity || 0);
          const avg = Number(h.averageBuyPrice || h.averagePrice || h.avgPrice || 0);
          const liveMatch =
            (selectedStock && String(selectedStock.symbol).toUpperCase() === sym && Number(selectedStock.price)) ||
            (watchlist.find((w) => String(w.symbol).toUpperCase() === sym)?.price);
          const ltp = Number(liveMatch || h.currentPrice || h.ltp || avg || 0);
          const pnl = (ltp - avg) * qty;
          return `
          <tr data-open-symbol="${sym}" data-qty="${qty}" data-avg="${avg}">
            <td><strong>${sym}</strong></td>
            <td>${qty}</td>
            <td>${formatINR(avg)}</td>
            <td class="pos-ltp">${formatINR(ltp)}</td>
            <td class="pos-pnl ${pnl >= 0 ? "up" : "down"}">${pnl >= 0 ? "+" : ""}${formatINR(pnl)}</td>
            <td>
              <button type="button" onclick="closePosition('${sym}', ${qty}, ${ltp})"
                style="padding:4px 10px;border:1px solid #cbd5e1;background:#fff;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;">
                Close
              </button>
            </td>
          </tr>`;
        })
        .join("");
    }

    html += `
      <tr>
        <td colspan="6" style="font-weight:700;background:#f1f5f9;font-size:12px;">CLOSED POSITIONS</td>
      </tr>
    `;

    if (closedPositions.length === 0) {
      html += `<tr><td colspan="6" class="muted">No closed positions yet.</td></tr>`;
    } else {
      html += closedPositions
        .map((c) => `
        <tr>
          <td><strong>${c.symbol}</strong></td>
          <td>${c.qty}</td>
          <td>${formatINR(c.avgBuy)}</td>
          <td>${formatINR(c.exitPrice)}</td>
          <td class="${c.realizedPnl >= 0 ? "up" : "down"}">${c.realizedPnl >= 0 ? "+" : ""}${formatINR(c.realizedPnl)}</td>
          <td><span class="muted">Closed</span></td>
        </tr>`)
        .join("");
    }

    tbody.innerHTML = html;
    if (typeof updateLivePortfolioPrices === "function") {
      updateLivePortfolioPrices();
    }
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="muted">Could not load portfolio (${err.message}).</td></tr>`;
  }
}

// ==========================================
// Auth Modal (Login / Register)
// ==========================================

function setAuthMode(mode) {
  authMode = mode;
  const isReg = mode === "register";
  const tabLogin = document.getElementById("tabLoginMode");
  const tabReg = document.getElementById("tabRegisterMode");
  const firstNameEl = document.getElementById("regFirstName");
  const lastNameEl = document.getElementById("regLastName");
  const titleEl = document.getElementById("authTitle");
  const submitBtn = document.getElementById("loginSubmitBtn");
  const errEl = document.getElementById("authError");

  if (tabLogin) tabLogin.classList.toggle("active", !isReg);
  if (tabReg) tabReg.classList.toggle("active", isReg);
  if (firstNameEl) firstNameEl.style.display = isReg ? "block" : "none";
  if (lastNameEl) lastNameEl.style.display = isReg ? "block" : "none";
  if (titleEl) titleEl.textContent = isReg ? "Create TRADEX Account" : "Login to TRADEX";
  if (submitBtn) submitBtn.textContent = isReg ? "Register" : "Login";
  if (errEl) errEl.textContent = "";
}

async function handleAuthSubmit() {
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value.trim();
  const errEl = document.getElementById("authError");
  errEl.textContent = "";

  if (!email || !password) {
    errEl.textContent = "Email and password are required.";
    return;
  }

  try {
    if (authMode === "register") {
      const firstName = document.getElementById("regFirstName").value.trim();
      const lastName = document.getElementById("regLastName").value.trim();
      const res = await apiFetch(API.REGISTER, {
        method: "POST",
        body: JSON.stringify({ firstName, lastName, email, password })
      });
      const token = res && (res.token || res.accessToken);
      if (token) {
        authToken = token;
        localStorage.setItem("tradex_token", authToken);
      }

      const userObj = (res && (res.user || res.data)) || { firstName, lastName, email };
      currentUser = userObj;
      const fullName = [firstName || userObj.firstName, lastName || userObj.lastName].filter(Boolean).join(" ");
      const displayLabel = fullName || userObj.name || userObj.fullName || userObj.username || email;
      localStorage.setItem("tradex_user", JSON.stringify(currentUser));
      localStorage.setItem("tradex_user_label", displayLabel);
      if (typeof updateUserAvatar === "function") updateUserAvatar(displayLabel);

      showToast("✅ Registered successfully! You can now trade.");
      document.getElementById("authModal").classList.add("hidden");
    } else {
      const res = await apiFetch(API.LOGIN, {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      const token = res && (res.token || res.accessToken);
      if (token) {
        authToken = token;
        localStorage.setItem("tradex_token", authToken);
      }

      const userObj = (res && (res.user || res.data)) || { email };
      currentUser = userObj;
      const fullName = [userObj.firstName, userObj.lastName].filter(Boolean).join(" ");
      const displayLabel = fullName || userObj.name || userObj.fullName || userObj.username || email;
      localStorage.setItem("tradex_user", JSON.stringify(currentUser));
      localStorage.setItem("tradex_user_label", displayLabel);
      if (typeof updateUserAvatar === "function") updateUserAvatar(displayLabel);

      showToast("✅ Logged in successfully!");
      document.getElementById("authModal").classList.add("hidden");
      loadOrders();
      loadPortfolio();
    }
  } catch (err) {
    const msg = String(err?.message || "");
    if (
      authMode === "register" &&
      /409|already exists|duplicate|user exists|email exists/i.test(msg)
    ) {
      errEl.textContent = "User already exists";
    } else {
      errEl.textContent = msg || "Authentication failed";
    }
  }
}

// ==========================================
// Event Listeners & Init
// ==========================================
function bindEvents() {

// Logo click -> Market tab
  const logoBtn = document.getElementById("logoBrandBtn");
  if (logoBtn) {
    logoBtn.addEventListener("click", () => {
      document.querySelector('.tab-btn[data-tab="market"]')?.click();
    });

}
  // Top Tabs
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      const target = document.getElementById(`tab-${btn.dataset.tab}`);
      if (target) target.classList.add("active");

      if (btn.dataset.tab === "orders") loadOrders();
      if (btn.dataset.tab === "portfolio") loadPortfolio();


    });
  });

  // Timeframe buttons
  document.querySelectorAll(".tf-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tf-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      if (candleSeries) {
        candleSeries.setData(generateCandles(selectedStock.price));
        chart.timeScale().fitContent();
      }
    });
  });

  // Watchlist search



  // Buy / Sell toggle
  document.getElementById("btnBuySide").addEventListener("click", () => {
    orderSide = "BUY";
    document.getElementById("btnBuySide").classList.add("active");
    document.getElementById("btnSellSide").classList.remove("active");
    updateOrderSummary();
  });
  document.getElementById("btnSellSide").addEventListener("click", () => {
    orderSide = "SELL";
    document.getElementById("btnSellSide").classList.add("active");
    document.getElementById("btnBuySide").classList.remove("active");
    updateOrderSummary();
  });

  // Product toggle (MIS / CNC)
  document.querySelectorAll(".prod-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".prod-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      productType = btn.dataset.prod;
      updateOrderSummary();
    });
  });

  // Market / Limit toggle
  document.getElementById("typeMarket").addEventListener("click", () => {
    priceType = "MARKET";
    document.getElementById("typeMarket").classList.add("active");
    document.getElementById("typeLimit").classList.remove("active");
    document.getElementById("orderPrice").disabled = true;
    updateOrderSummary();
  });
  document.getElementById("typeLimit").addEventListener("click", () => {
    priceType = "LIMIT";
    document.getElementById("typeLimit").classList.add("active");
    document.getElementById("typeMarket").classList.remove("active");
    document.getElementById("orderPrice").disabled = false;
    updateOrderSummary();
  });

  // Quantity controls
  document.getElementById("qtyMinus").addEventListener("click", () => {
    const inp = document.getElementById("orderQty");
    inp.value = Math.max(1, Number(inp.value) - 1);
    updateOrderSummary();
  });
  document.getElementById("qtyPlus").addEventListener("click", () => {
    const inp = document.getElementById("orderQty");
    inp.value = Number(inp.value) + 1;
    updateOrderSummary();
  });
  document.getElementById("orderQty").addEventListener("input", updateOrderSummary);
  document.getElementById("orderPrice").addEventListener("input", updateOrderSummary);

  // Action buttons
  document.getElementById("placeOrderBtn").addEventListener("click", placeOrder);
  document.getElementById("refreshAiBtn").addEventListener("click", runAiAnalysis);
  document.getElementById("reloadOrdersBtn").addEventListener("click", loadOrders);
  document.getElementById("reloadPortfolioBtn").addEventListener("click", loadPortfolio);

  // Funds
  document.getElementById("addFundsBtn").addEventListener("click", () => {
    const amt = Number(document.getElementById("depositAmount").value);
    if (amt > 0) {
      walletBalance += amt;
      updateOrderSummary();
      showToast(`✅ Added ${formatINR(amt)} to wallet`);
    }
  });

  // Auth Modal
  document.getElementById("authBtn").addEventListener("click", () => {
    document.getElementById("authModal").classList.remove("hidden");
  });
  document.getElementById("closeAuthBtn").addEventListener("click", () => {
    document.getElementById("authModal").classList.add("hidden");
  });
  document.getElementById("tabLoginMode").addEventListener("click", () => setAuthMode("login"));
  document.getElementById("tabRegisterMode").addEventListener("click", () => setAuthMode("register"));
  document.getElementById("loginSubmitBtn").addEventListener("click", handleAuthSubmit);

  const topSearchInput =
      document.getElementById("globalSearch") ||
      document.getElementById("stockSearchInput") ||
      document.querySelector('input[placeholder*="Search"]');
    const globalSearchBtn = document.getElementById("globalSearchBtn");
    const searchDropdown = document.getElementById("searchResultsDropdown");

    if (topSearchInput) {
      topSearchInput.addEventListener("input", (e) => {
        clearTimeout(nseSearchTimer);
        nseSearchTimer = setTimeout(() => searchNseStocks(e.target.value), 250);
      });
    }

  if (globalSearchBtn) {
      globalSearchBtn.addEventListener("click", () => {
        clearTimeout(nseSearchTimer);
        const q = topSearchInput ? topSearchInput.value.trim() : "";
        if (!q && searchDropdown && searchDropdown.style.display === "block") {
          searchDropdown.style.display = "none";
          return;
        }
        searchNseStocks(q || "A");
        if (topSearchInput) topSearchInput.focus();
      });
    }

    document.addEventListener("click", (e) => {
      if (
        searchDropdown &&
        !e.target.closest("#searchResultsDropdown") &&
        !e.target.closest("#globalSearch") &&
        !e.target.closest("#stockSearchInput") &&
        !e.target.closest("#globalSearchBtn")
      ) {
        searchDropdown.style.display = "none";
      }
    });
}

  let liveTickerInterval = null;
  let lastCandle = null;

  function startLiveMarketFeed() {
      if (liveTickerInterval) clearInterval(liveTickerInterval);

      const existing = candleSeries && typeof candleSeries.data === "function" ? candleSeries.data() : [];
      if (Array.isArray(existing) && existing.length > 0) {
        const latestBar = existing[existing.length - 1];
        lastCandle = {
          ...latestBar,
          open: Number(latestBar.open ?? selectedStock.price),
          high: Number(latestBar.high ?? selectedStock.price),
          low: Number(latestBar.low ?? selectedStock.price),
          close: Number(latestBar.close ?? selectedStock.price)
        };
      } else {
        const now = Math.floor(Date.now() / 1000);
        lastCandle = {
          time: now,
          open: selectedStock.price,
          high: selectedStock.price,
          low: selectedStock.price,
          close: selectedStock.price
        };
      }

      liveTickerInterval = setInterval(() => {
        if (!selectedStock) return;

        const base = Number(selectedStock.price) || 100;
        const prev = Number(selectedStock.prev) || base;
        const tickPct = (Math.random() - 0.495) * 0.0025; // ~ -0.12% to +0.12% per tick
        const nextPrice = Math.max(1, Number((base * (1 + tickPct)).toFixed(2)));
        const nextChange = Number((nextPrice - prev).toFixed(2));
        const nextPct = prev > 0 ? Number(((nextChange / prev) * 100).toFixed(2)) : 0;

        selectedStock.price = nextPrice;
        selectedStock.change = nextChange;
        selectedStock.pct = nextPct;

        const wIdx = watchlist.findIndex((w) => w.symbol === selectedStock.symbol);
        if (wIdx !== -1) {
          watchlist[wIdx].price = nextPrice;
          watchlist[wIdx].change = nextChange;
          watchlist[wIdx].pct = nextPct;
        }

        const isUp = nextChange >= 0;
        const priceEl = document.getElementById("stockPrice");
        const changeEl = document.getElementById("stockChange");
        if (priceEl) priceEl.textContent = formatINR(nextPrice);
        if (changeEl) {
          changeEl.textContent = `${isUp ? "+" : ""}${formatINR(nextChange)} (${isUp ? "+" : ""}${nextPct.toFixed(2)}%)`;
          changeEl.className = isUp ? "up" : "down";
        }

        const orderPriceEl = document.getElementById("orderPrice");
        if (orderPriceEl && priceType === "MARKET") {
          orderPriceEl.value = nextPrice.toFixed(2);
        }

        if (candleSeries && lastCandle && lastCandle.time !== undefined) {
          const latestSeriesData = typeof candleSeries.data === "function" ? candleSeries.data() : [];
          if (Array.isArray(latestSeriesData) && latestSeriesData.length > 0) {
            const latestBar = latestSeriesData[latestSeriesData.length - 1];
            lastCandle.time = latestBar.time;
            lastCandle.open = Number(latestBar.open ?? lastCandle.open);
            lastCandle.high = Math.max(Number(latestBar.high ?? lastCandle.high), nextPrice);
            lastCandle.low = Math.min(Number(latestBar.low ?? lastCandle.low), nextPrice);
          } else {
            lastCandle.high = Math.max(Number(lastCandle.high), nextPrice);
            lastCandle.low = Math.min(Number(lastCandle.low), nextPrice);
          }
          lastCandle.close = nextPrice;

          try {
            candleSeries.update({
              time: lastCandle.time,
              open: Number(lastCandle.open),
              high: Number(lastCandle.high),
              low: Number(lastCandle.low),
              close: Number(lastCandle.close)
            });
          } catch (err) {}
        }

        renderWatchlist(document.getElementById("watchlistSearch")?.value || "");
        updateOrderSummary();
        updateLivePortfolioPrices();
        updateLiveIndices();
      }, 800);
    }

    let indicesState = (() => {
      try {
        const saved = JSON.parse(localStorage.getItem("tradesky_indices_v1") || "null");
        if (saved && saved.nifty && saved.sensex) return saved;
      } catch (e) {}
      return {
        nifty: { price: 22453.20, prev: 22359.35 },
        sensex: { price: 73850.10, prev: 73570.40 }
      };
    })();

    function updateLiveIndices() {
      const niftyEl = document.getElementById("niftyPrice");
      const niftyChgEl = document.getElementById("niftyChange");
      const sensexEl = document.getElementById("sensexPrice");
      const sensexChgEl = document.getElementById("sensexChange");
      if (!niftyEl && !sensexEl) return;

      ["nifty", "sensex"].forEach((key) => {
        const item = indicesState[key];
        const tickPct = (Math.random() - 0.495) * 0.0018;
        item.price = Math.max(100, Number((Number(item.price) * (1 + tickPct)).toFixed(2)));
      });

      try {
        localStorage.setItem("tradesky_indices_v1", JSON.stringify(indicesState));
      } catch (e) {}

      const nPct = (((indicesState.nifty.price - indicesState.nifty.prev) / indicesState.nifty.prev) * 100).toFixed(2);
      const nUp = Number(nPct) >= 0;
      if (niftyEl) {
        niftyEl.textContent = indicesState.nifty.price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      }
      if (niftyChgEl) {
        niftyChgEl.textContent = `(${nUp ? "+" : ""}${nPct}%)`;
        niftyChgEl.className = nUp ? "up" : "down";
      }

      const sPct = (((indicesState.sensex.price - indicesState.sensex.prev) / indicesState.sensex.prev) * 100).toFixed(2);
      const sUp = Number(sPct) >= 0;
      if (sensexEl) {
        sensexEl.textContent = indicesState.sensex.price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      }
      if (sensexChgEl) {
        sensexChgEl.textContent = `(${sUp ? "+" : ""}${sPct}%)`;
        sensexChgEl.className = sUp ? "up" : "down";
      }
    }

    document.addEventListener("DOMContentLoaded", () => {
      updateLiveIndices();
    });

    function updateLivePortfolioPrices() {
      const tbody = document.getElementById("portfolioTableBody");
      if (!tbody) return;

      const rows = tbody.querySelectorAll("tr[data-open-symbol]");
      if (!rows.length) return;

      let totalUnrealized = 0;

      rows.forEach((row) => {
        const sym = row.dataset.openSymbol;
        const qty = Number(row.dataset.qty || 0);
        const avg = Number(row.dataset.avg || 0);

        let livePrice = null;
        if (selectedStock && String(selectedStock.symbol).toUpperCase() === sym) {
          livePrice = Number(selectedStock.price);
        } else {
          const wItem = watchlist.find((w) => String(w.symbol).toUpperCase() === sym);
          if (wItem) {
            const tickPct = (Math.random() - 0.495) * 0.0025;
            wItem.price = Math.max(1, Number((Number(wItem.price) * (1 + tickPct)).toFixed(2)));
            livePrice = wItem.price;
          }
        }

        const ltpCell = row.querySelector(".pos-ltp");
        const pnlCell = row.querySelector(".pos-pnl");

        if (!livePrice && ltpCell) {
          const parsed = Number(ltpCell.textContent.replace(/[₹,\s]/g, ""));
          if (parsed > 0) {
            const tickPct = (Math.random() - 0.495) * 0.0025;
            livePrice = Math.max(1, Number((parsed * (1 + tickPct)).toFixed(2)));
          }
        }

        if (livePrice && ltpCell && pnlCell) {
          const pnl = (livePrice - avg) * qty;
          totalUnrealized += pnl;

          ltpCell.textContent = formatINR(livePrice);
          pnlCell.textContent = `${pnl >= 0 ? "+" : ""}${formatINR(pnl)}`;
          pnlCell.className = `pos-pnl ${pnl >= 0 ? "up" : "down"}`;
        }
      });

      const summarySpan = tbody.querySelector("tr:first-child span");
      if (summarySpan) {
        summarySpan.textContent = `${totalUnrealized >= 0 ? "+" : ""}${formatINR(totalUnrealized)}`;
        summarySpan.className = totalUnrealized >= 0 ? "up" : "down";
      }
    }

// Start App
document.addEventListener("DOMContentLoaded", () => {
  bindEvents();
  renderWatchlist();
  initChart();
  selectStock(watchlist[0]);
  startLiveMarketFeed();
});

document.addEventListener("click", (e) => {
  const btn = e.target.closest("#watchlistToggleBtn");
  if (!btn) return;
  if (typeof selectedStock === "undefined" || !selectedStock || !selectedStock.symbol) return;
  if (typeof watchlist === "undefined" || !Array.isArray(watchlist)) return;

  const sym = String(selectedStock.symbol).toUpperCase();
  const idx = watchlist.findIndex((w) => String(w.symbol).toUpperCase() === sym);

  if (idx !== -1) {
    if (watchlist.length <= 1) return;
    watchlist.splice(idx, 1);
    btn.textContent = "+";
  } else {
    watchlist.unshift({ ...selectedStock, symbol: sym });
    btn.textContent = "✓";
  }

  try {
    localStorage.setItem("tradex_watchlist_v1", JSON.stringify(watchlist));
  } catch (err) {}

  if (typeof renderWatchlist === "function") {
    const q = document.getElementById("watchlistSearch")?.value || "";
    renderWatchlist(q);
  }


});

function closeLoginModalNow() {
  const authModalEl = document.getElementById("authModal");
  if (authModalEl) {
    authModalEl.classList.add("hidden");
    authModalEl.style.setProperty("display", "none", "important");
  }

  const heading = Array.from(document.querySelectorAll("h1, h2, h3, h4, p, div, span"))
    .find(
      (el) =>
        /login to tradex/i.test((el.textContent || "").trim()) &&
        el.children.length === 0 &&
        el.offsetParent !== null
    );
  if (!heading) return;

  let card = heading.parentElement;
  for (let i = 0; i < 6 && card && card.parentElement; i++) {
    const r = card.getBoundingClientRect();
    if (r.width >= 280 && r.width <= 650 && r.height >= 260 && r.height <= 750) break;
    card = card.parentElement;
  }

  const overlay = card && card.parentElement;
  if (overlay && overlay !== document.body && overlay.offsetWidth >= window.innerWidth * 0.8) {
    overlay.style.setProperty("display", "none", "important");
  } else if (card) {
    card.style.setProperty("display", "none", "important");
  }
}

function addLoginCloseBtn() {
  const heading = Array.from(document.querySelectorAll("h1, h2, h3, h4, p, div, span"))
    .find(
      (el) =>
        /login to tradex/i.test((el.textContent || "").trim()) &&
        el.children.length === 0 &&
        el.offsetParent !== null
    );
  if (!heading) return;

  let card = heading.parentElement;
  for (let i = 0; i < 6 && card && card.parentElement; i++) {
    const r = card.getBoundingClientRect();
    if (r.width >= 280 && r.width <= 650 && r.height >= 260 && r.height <= 750) break;
    card = card.parentElement;
  }

  if (!card || card === document.body || card.tagName === "HEADER") return;
  if (card.querySelector("#modalCloseX")) return;

  if (window.getComputedStyle(card).position === "static") {
    card.style.position = "relative";
  }

  const btn = document.createElement("button");
  btn.id = "modalCloseX";
  btn.type = "button";
  btn.textContent = "×";
  btn.title = "Close";
  btn.style.cssText =
    "position:absolute;top:12px;right:12px;width:28px;height:28px;border-radius:50%;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;font-size:18px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:9999;";

  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeLoginModalNow();
  });

  card.appendChild(btn);
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeLoginModalNow();
});

setInterval(addLoginCloseBtn, 500);

function computeInitials(label) {
  const clean = String(label || "").trim();
  if (!clean) return "";
  const base = clean.includes("@") ? clean.split("@")[0] : clean;
  const parts = base.replace(/[._-]+/g, " ").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

function updateUserAvatar(label) {
  const initials = computeInitials(label);
  if (!initials) return;

  const badge =
    document.getElementById("userAvatar") ||
    document.getElementById("avatarBtn") ||
    document.querySelector(".avatar, .user-avatar") ||
    Array.from(document.querySelectorAll("header button, header div, header span, nav button, nav div, nav span")).find((el) => {
      const t = (el.textContent || "").trim();
      const r = el.getBoundingClientRect();
      return el.children.length === 0 && /^[A-Z]{1,3}$/.test(t) && r.top < 140 && r.width >= 20 && r.width <= 80;
    });

  if (badge) {
    badge.textContent = initials;
    badge.title = label;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  try {
    const savedLabel = localStorage.getItem("tradex_user_label");
    if (savedLabel) updateUserAvatar(savedLabel);
  } catch (e) {}
});