// ── State ──
let trades = [], plan = {}, checkState = {}, imgData = null;
let pnlChart = null, dowChart = null, deferredPrompt = null;

const PLAN_KEY = 'mcx_plan_v2';
const CHECK_KEY = 'mcx_checks_v2';

const CHECKS = [
  "Calculated today's CPR levels (Pivot, Top CPR, Bottom CPR)",
  "Noted R1, R2, S1, S2 on chart",
  "Checked overnight NYMEX WTI crude move",
  "Checked USD/INR trend for the day",
  "Identified CPR width (narrow = trending, wide = choppy)",
  "Checked if EIA inventory report is today (Wednesday ~8 PM IST)",
  "Set max loss for today — won't cross it no matter what",
  "Marked 9 EMA, 21 EMA, 50 EMA on 15-min chart",
  "Decided max number of trades for today",
  "Mindset check: calm and disciplined, no revenge trading"
];

// ── Init ──
window.addEventListener('DOMContentLoaded', async () => {
  setDefaults();
  setupPWA();
  setupRealtime();
  try { const d = localStorage.getItem(CHECK_KEY); if (d) checkState = JSON.parse(d); } catch (e) {}
  try { const d = localStorage.getItem(PLAN_KEY); if (d) plan = JSON.parse(d); } catch (e) {}
  renderChecklist();
  loadPlan();
  await loadTrades();
  syncOfflineTrades();
});

async function loadTrades() {
  setSyncStatus('syncing');
  trades = await dbFetchTrades();
  updateHeader();
}

function updateHeader() {
  const closed = trades.filter(t => t.result !== 'OPEN');
  const pnl = closed.reduce((s, t) => s + (t.pnl || 0), 0);
  const el = document.getElementById('hdr-sub');
  if (el) el.textContent = `${trades.length} trades · P&L: ${pnl >= 0 ? '+' : ''}₹${Math.round(pnl).toLocaleString('en-IN')}`;
}

function setDefaults() {
  const now = new Date();
  const d = document.getElementById('t-date'); if (d) d.value = now.toISOString().slice(0, 10);
  const t = document.getElementById('t-time'); if (t) t.value = now.toTimeString().slice(0, 5);
}

// ── Tabs ──
function sw(name, el) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  document.getElementById('panel-' + name).classList.add('active');
  if (name === 'history') renderHistory();
  if (name === 'stats') renderStats();
  if (name === 'chart') renderCharts();
  if (name === 'checklist') renderChecklist();
}

// ── Form ──
function setDir(dir) {
  document.getElementById('t-dir').value = dir;
  document.querySelectorAll('.qbtn').forEach(b => b.style.opacity = '0.5');
  const btn = dir === 'BUY' ? document.querySelector('.buy-btn') : document.querySelector('.sell-btn');
  if (btn) btn.style.opacity = '1';
}

function setupRealtime() {
  ['t-entry', 't-sl', 't-target', 't-exit', 't-dir', 't-lot', 't-lots'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', updatePnLPreview);
  });
}

function updatePnLPreview() {
  const entry = parseFloat(document.getElementById('t-entry').value);
  const sl = parseFloat(document.getElementById('t-sl').value);
  const target = parseFloat(document.getElementById('t-target').value);
  const exit = parseFloat(document.getElementById('t-exit').value);
  const dir = document.getElementById('t-dir').value;
  const lotType = document.getElementById('t-lot').value;
  const lots = parseInt(document.getElementById('t-lots').value) || 1;
  const mult = lotType === 'Mini' ? 10 : 100;
  const box = document.getElementById('pnl-preview');
  if (!box) return;
  let parts = [];
  if (entry && sl) parts.push(`Risk: ₹${Math.round(Math.abs(entry - sl) * mult * lots).toLocaleString('en-IN')}`);
  if (entry && target) parts.push(`Reward: ₹${Math.round(Math.abs(target - entry) * mult * lots).toLocaleString('en-IN')}`);
  if (entry && sl && target) parts.push(`R:R = ${(Math.abs(target - entry) / Math.abs(entry - sl)).toFixed(2)}:1`);
  if (entry && exit) {
    const pnl = (dir === 'BUY' ? exit - entry : entry - exit) * mult * lots;
    parts.push(`P&L: ${pnl >= 0 ? '+' : ''}₹${Math.round(pnl).toLocaleString('en-IN')} ${pnl >= 0 ? '✅' : '❌'}`);
  }
  box.textContent = parts.join('  |  ') || 'Fill entry, SL and target to see risk/reward';
}

function previewImg(ev) {
  const f = ev.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = e => { imgData = e.target.result; document.getElementById('img-preview').innerHTML = `<img src="${imgData}" alt="chart">`; };
  r.readAsDataURL(f);
}

function calcPnL(t) {
  if (!t.exit) return null;
  const m = t.lotType === 'Mini' ? 10 : 100;
  return (t.direction === 'BUY' ? t.exit - t.entry : t.entry - t.exit) * m * t.lots;
}

async function saveTrade() {
  const entry = parseFloat(document.getElementById('t-entry').value);
  const sl = parseFloat(document.getElementById('t-sl').value);
  const target = parseFloat(document.getElementById('t-target').value);
  const exit = parseFloat(document.getElementById('t-exit').value) || null;
  if (!entry || !sl || !target) { alert('Please fill Entry, Stop Loss and Target.'); return; }

  const btn = document.querySelector('.save-btn');
  btn.textContent = '⏳ Saving...'; btn.disabled = true;

  const t = {
    id: Date.now(),
    date: document.getElementById('t-date').value || new Date().toISOString().slice(0, 10),
    time: document.getElementById('t-time').value,
    direction: document.getElementById('t-dir').value,
    lotType: document.getElementById('t-lot').value,
    lots: parseInt(document.getElementById('t-lots').value) || 1,
    entry, sl, target, exit,
    exitReason: document.getElementById('t-xr').value,
    cprPos: document.getElementById('t-cpr').value,
    maSignal: document.getElementById('t-ma').value,
    marketType: document.getElementById('t-mkt').value,
    emotion: document.getElementById('t-emo').value,
    nymex: document.getElementById('t-nymex').value,
    usdinr: document.getElementById('t-usdinr').value,
    notes: document.getElementById('t-notes').value,
    remarks: document.getElementById('t-remarks').value,
    screenshot: imgData || null
  };
  const pnl = calcPnL(t);
  t.result = pnl === null ? 'OPEN' : pnl >= 0 ? 'WIN' : 'LOSS';
  t.pnl = pnl;

  const saved = await dbSaveTrade(t);
  trades.unshift(t);
  updateHeader();

  ['t-entry', 't-sl', 't-target', 't-exit', 't-notes', 't-remarks'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  document.getElementById('t-xr').value = '';
  imgData = null;
  document.getElementById('img-preview').innerHTML = '';
  document.getElementById('pnl-preview').textContent = '';
  setDefaults();
  btn.textContent = saved ? '✅ Saved to cloud!' : '✅ Saved locally!';
  setTimeout(() => { btn.textContent = '💾 Save Trade'; btn.disabled = false; }, 2000);
}

// ── History ──
function renderHistory() {
  const tbody = document.getElementById('trade-list');
  const fD = document.getElementById('f-dir').value;
  const fR = document.getElementById('f-res').value;
  const fM = document.getElementById('f-mon').value;
  let f = trades.filter(t => {
    if (fD && t.direction !== fD) return false;
    if (fR && t.result !== fR) return false;
    if (fM && !t.date.startsWith(fM)) return false;
    return true;
  });
  const countEl = document.getElementById('f-count');
  if (countEl) countEl.textContent = `${f.length} trades found`;
  if (!f.length) { tbody.innerHTML = '<tr><td colspan="8"><div class="empty">No trades found. Log your first trade!</div></td></tr>'; return; }
  tbody.innerHTML = f.map(t => {
    const pnl = t.pnl;
    const ps = pnl !== null ? (pnl >= 0 ? `+₹${Math.round(pnl).toLocaleString('en-IN')}` : `-₹${Math.abs(Math.round(pnl)).toLocaleString('en-IN')}`) : '—';
    const pc = pnl === null ? '' : (pnl >= 0 ? 'pp' : 'np');
    const rc = t.result === 'WIN' ? 'b-win' : t.result === 'LOSS' ? 'b-loss' : 'b-open';
    const dc = t.direction === 'BUY' ? 'b-buy' : 'b-sell';
    const rem = (t.remarks || '').replace(/"/g, '&quot;');
    return `<tr>
      <td style="white-space:nowrap;font-size:12px">${t.date}<br><span style="color:#5a5e73">${t.time || ''}</span></td>
      <td><span class="badge ${dc}">${t.direction}</span></td>
      <td>₹${t.entry}</td>
      <td>${t.exit ? '₹' + t.exit : '—'}</td>
      <td class="${pc}">${ps}</td>
      <td><span class="badge ${rc}">${t.result}</span></td>
      <td style="font-size:11px;color:#8b8fa8">${(t.cprPos || '').split(' ')[0]}<br>${(t.maSignal || '').slice(0, 18)}</td>
      <td><input class="remarks-input" type="text" value="${rem}" placeholder="Add remark..." onblur="saveRemark(${t.id}, this.value)"></td>
    </tr>`;
  }).join('');
}

async function saveRemark(id, val) {
  const t = trades.find(t => t.id === id);
  if (t) { t.remarks = val; await dbUpdateRemarks(id, val); }
}

function clearF() {
  ['f-dir', 'f-res'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('f-mon').value = '';
  renderHistory();
}

// ── Charts ──
function renderCharts() {
  const closed = trades.filter(t => t.result !== 'OPEN' && t.pnl !== null).slice().reverse();
  const totalPnL = closed.reduce((s, t) => s + (t.pnl || 0), 0);
  const wins = closed.filter(t => t.result === 'WIN').length;
  const wr = closed.length ? ((wins / closed.length) * 100).toFixed(1) : 0;
  const metricsEl = document.getElementById('chart-metrics');
  if (metricsEl) metricsEl.innerHTML = `
    <div class="met"><div class="ml">Total P&L</div><div class="mv ${totalPnL >= 0 ? 'green' : 'red'}">${totalPnL >= 0 ? '+' : ''}₹${Math.round(totalPnL).toLocaleString('en-IN')}</div></div>
    <div class="met"><div class="ml">Win rate</div><div class="mv ${parseFloat(wr) >= 50 ? 'green' : 'red'}">${wr}%</div></div>
    <div class="met"><div class="ml">Closed</div><div class="mv">${closed.length}</div></div>
    <div class="met"><div class="ml">Open</div><div class="mv">${trades.filter(t => t.result === 'OPEN').length}</div></div>`;

  const dailyMap = {};
  closed.forEach(t => { if (!dailyMap[t.date]) dailyMap[t.date] = 0; dailyMap[t.date] += t.pnl || 0; });
  const days = Object.keys(dailyMap).sort();
  let cum = 0; const cumData = days.map(d => { cum += dailyMap[d]; return Math.round(cum); });

  if (pnlChart) pnlChart.destroy();
  const ctx1 = document.getElementById('pnl-chart');
  if (ctx1) pnlChart = new Chart(ctx1.getContext('2d'), {
    type: 'line',
    data: { labels: days, datasets: [{ data: cumData, borderColor: '#22c77a', backgroundColor: 'rgba(34,199,122,0.08)', fill: true, tension: 0.3, pointRadius: 3, borderWidth: 2 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { ticks: { color: '#8b8fa8', callback: v => '₹' + v.toLocaleString('en-IN') }, grid: { color: 'rgba(255,255,255,0.05)' } }, x: { ticks: { color: '#8b8fa8', maxTicksLimit: 7, font: { size: 11 } }, grid: { display: false } } } }
  });

  const dowMap = { Mon: { w: 0, l: 0 }, Tue: { w: 0, l: 0 }, Wed: { w: 0, l: 0 }, Thu: { w: 0, l: 0 }, Fri: { w: 0, l: 0 } };
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  closed.forEach(t => { const d = new Date(t.date); const n = dayNames[d.getDay()]; if (dowMap[n]) { if (t.result === 'WIN') dowMap[n].w++; else dowMap[n].l++; } });

  if (dowChart) dowChart.destroy();
  const ctx2 = document.getElementById('dow-chart');
  if (ctx2) dowChart = new Chart(ctx2.getContext('2d'), {
    type: 'bar',
    data: { labels: Object.keys(dowMap), datasets: [{ label: 'Wins', data: Object.values(dowMap).map(v => v.w), backgroundColor: 'rgba(34,199,122,0.7)', borderWidth: 0 }, { label: 'Losses', data: Object.values(dowMap).map(v => v.l), backgroundColor: 'rgba(240,79,84,0.7)', borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: '#8b8fa8' }, grid: { display: false } }, y: { ticks: { color: '#8b8fa8', stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.05)' } } } }
  });

  const dotsEl = document.getElementById('streak-dots');
  if (dotsEl) dotsEl.innerHTML = trades.slice(0, 50).map(t => {
    const c = t.result === 'WIN' ? '#22c77a' : t.result === 'LOSS' ? '#f04f54' : '#5a5e73';
    return `<div class="streak-dot" style="background:${c}" title="${t.date} ${t.direction} ₹${t.entry} → ${t.result}"></div>`;
  }).join('');
}

// ── Stats ──
function renderStats() {
  const closed = trades.filter(t => t.result !== 'OPEN');
  const wins = closed.filter(t => t.result === 'WIN');
  const losses = closed.filter(t => t.result === 'LOSS');
  const totalPnL = closed.reduce((s, t) => s + (t.pnl || 0), 0);
  const wr = closed.length ? ((wins.length / closed.length) * 100).toFixed(1) : null;
  const pnls = closed.map(t => t.pnl || 0);
  const avgRR = closed.length ? closed.reduce((s, t) => { const r = Math.abs(t.entry - t.sl); const rw = Math.abs(t.target - t.entry); return s + (r > 0 ? rw / r : 0); }, 0) / closed.length : null;

  const set = (id, val, cls) => { const el = document.getElementById(id); if (el) { el.textContent = val; if (cls) el.className = 'mv ' + cls; } };
  set('s-total', trades.length);
  set('s-wr', wr ? wr + '%' : '—', parseFloat(wr) >= 50 ? 'green' : 'red');
  set('s-pnl', (totalPnL >= 0 ? '+₹' : '-₹') + Math.abs(Math.round(totalPnL)).toLocaleString('en-IN'), totalPnL >= 0 ? 'green' : 'red');
  set('s-rr', avgRR ? avgRR.toFixed(2) + ':1' : '—');
  set('s-best', pnls.length ? '+₹' + Math.round(Math.max(...pnls)).toLocaleString('en-IN') : '—');
  set('s-worst', pnls.length ? '-₹' + Math.abs(Math.round(Math.min(...pnls))).toLocaleString('en-IN') : '—');
  set('s-avgw', wins.length ? '+₹' + Math.round(wins.reduce((s, t) => s + t.pnl, 0) / wins.length).toLocaleString('en-IN') : '—');
  set('s-avgl', losses.length ? '-₹' + Math.abs(Math.round(losses.reduce((s, t) => s + t.pnl, 0) / losses.length)).toLocaleString('en-IN') : '—');

  const grp = (key) => {
    const map = {};
    closed.forEach(t => { const k = t[key] || 'Unknown'; if (!map[k]) map[k] = { w: 0, n: 0, pnl: 0 }; map[k].n++; map[k].pnl += t.pnl || 0; if (t.result === 'WIN') map[k].w++; });
    return Object.entries(map).sort((a, b) => b[1].pnl - a[1].pnl).map(([k, v]) => {
      const wr = ((v.w / v.n) * 100).toFixed(0);
      return `<div class="stat-row"><span class="stat-key" title="${k}">${k}</span><span class="stat-n">${v.n}</span><span class="stat-wr">${wr}%</span><span class="stat-pnl ${v.pnl >= 0 ? 'pp' : 'np'}">${v.pnl >= 0 ? '+' : ''}₹${Math.round(v.pnl).toLocaleString('en-IN')}</span></div>`;
    }).join('') || '<div style="font-size:13px;color:#5a5e73;padding:.5rem 0">No closed trades yet.</div>';
  };
  document.getElementById('cpr-stats').innerHTML = grp('cprPos');
  document.getElementById('ma-stats').innerHTML = grp('maSignal');
  document.getElementById('emo-stats').innerHTML = grp('emotion');
  document.getElementById('mkt-stats').innerHTML = grp('marketType');
}

// ── Checklist ──
function renderChecklist() {
  const container = document.getElementById('checklist-items');
  if (!container) return;
  container.innerHTML = CHECKS.map((c, i) => `
    <div class="check-item ${checkState[i] ? 'done' : ''}" id="ci-${i}">
      <input type="checkbox" id="chk-${i}" ${checkState[i] ? 'checked' : ''} onchange="toggleCheck(${i})">
      <label for="chk-${i}">${c}</label>
    </div>`).join('');
  updateCheckScore();
}

function toggleCheck(i) {
  checkState[i] = document.getElementById('chk-' + i).checked;
  const row = document.getElementById('ci-' + i);
  if (row) row.className = 'check-item ' + (checkState[i] ? 'done' : '');
  try { localStorage.setItem(CHECK_KEY, JSON.stringify(checkState)); } catch (e) {}
  updateCheckScore();
}

function updateCheckScore() {
  const done = Object.values(checkState).filter(Boolean).length;
  const el = document.getElementById('check-score');
  if (el) el.textContent = `${done} / ${CHECKS.length} complete${done === CHECKS.length ? ' — ✅ Ready to trade!' : ''}`;
}

function resetChecklist() {
  checkState = {};
  try { localStorage.setItem(CHECK_KEY, JSON.stringify({})); } catch (e) {}
  renderChecklist();
}

function savePlan() {
  plan = {
    bias: document.getElementById('plan-bias').value,
    levels: document.getElementById('plan-levels').value,
    maxTrades: document.getElementById('plan-max').value,
    maxLoss: document.getElementById('plan-maxloss').value,
    notes: document.getElementById('plan-notes').value,
  };
  try { localStorage.setItem(PLAN_KEY, JSON.stringify(plan)); } catch (e) {}
  alert('✅ Plan saved!');
}

function loadPlan() {
  const fields = { 'plan-bias': plan.bias, 'plan-levels': plan.levels, 'plan-max': plan.maxTrades, 'plan-maxloss': plan.maxLoss, 'plan-notes': plan.notes };
  Object.entries(fields).forEach(([id, val]) => { const el = document.getElementById(id); if (el && val) el.value = val; });
}

// ── CPR ──
function calcCPR() {
  const h = parseFloat(document.getElementById('ch').value);
  const l = parseFloat(document.getElementById('cl').value);
  const c = parseFloat(document.getElementById('cc').value);
  if (!h || !l || !c) { alert('Enter High, Low and Close.'); return; }
  const P = (h + l + c) / 3, TC = (h + l) / 2, BC = 2 * P - TC;
  const R1 = 2 * P - l, S1 = 2 * P - h, R2 = P + (h - l), S2 = P - (h - l);
  const width = Math.abs(TC - BC); const narrow = width < (h - l) * 0.15;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = '₹' + v.toFixed(2); };
  set('cr-r2', R2); set('cr-r1', R1); set('cr-tc', TC); set('cr-p', P); set('cr-bc', BC); set('cr-s1', S1); set('cr-s2', S2);
  const n = document.getElementById('cpr-note');
  if (n) n.textContent = `CPR width: ₹${width.toFixed(2)} — ${narrow ? '🟢 Narrow CPR → Trending day. Trade breakouts.' : '🟡 Wide CPR → Choppy day. Trade reversals at R1/R2/S1/S2.'}`;
  const r = document.getElementById('cpr-result'); if (r) r.style.display = 'block';
}

// ── Export ──
function exportSheet() {
  const selMonth = prompt('Export which month? (YYYY-MM)', new Date().toISOString().slice(0, 7));
  if (!selMonth) return;
  const monthly = trades.filter(t => t.date && t.date.startsWith(selMonth));
  if (!monthly.length) { alert(`No trades for ${selMonth}.`); return; }
  const wb = XLSX.utils.book_new();
  const hdrs = ['Date', 'Time', 'Direction', 'Lot Type', 'Lots', 'Entry (₹)', 'Stop Loss (₹)', 'Target (₹)', 'Exit (₹)', 'P&L (₹)', 'Result', 'Exit Reason', 'CPR Position', 'MA Signal', 'Market Type', 'Emotion', 'NYMEX Move', 'USD/INR', 'Notes', 'Your Remarks'];
  const rows = monthly.map(t => [t.date, t.time || '', t.direction, t.lotType, t.lots, t.entry, t.sl, t.target, t.exit || '', t.pnl !== null ? Math.round(t.pnl) : '', t.result, t.exitReason || '', t.cprPos || '', t.maSignal || '', t.marketType || '', t.emotion || '', t.nymex || '', t.usdinr || '', t.notes || '', t.remarks || '']);
  const ws = XLSX.utils.aoa_to_sheet([hdrs, ...rows]);
  ws['!cols'] = hdrs.map((_, i) => ({ wch: i >= 18 ? 32 : 14 }));
  const closed = monthly.filter(t => t.result !== 'OPEN');
  const wins = closed.filter(t => t.result === 'WIN');
  const totalPnL = closed.reduce((s, t) => s + (t.pnl || 0), 0);
  const wr = closed.length ? ((wins.length / closed.length) * 100).toFixed(1) : 0;
  const summary = [
    ['MCX Crude Oil — Monthly Report', selMonth], [''],
    ['Total trades', monthly.length], ['Wins', wins.length],
    ['Losses', closed.filter(t => t.result === 'LOSS').length],
    ['Win rate', wr + '%'], ['Total P&L (₹)', Math.round(totalPnL)], [''],
    ['Date', 'P&L (₹)', 'Trades', 'Wins', 'Losses']
  ];
  const dm = {};
  monthly.forEach(t => { if (!dm[t.date]) dm[t.date] = { pnl: 0, n: 0, w: 0, l: 0 }; dm[t.date].pnl += (t.pnl || 0); dm[t.date].n++; if (t.result === 'WIN') dm[t.date].w++; if (t.result === 'LOSS') dm[t.date].l++; });
  Object.entries(dm).sort().forEach(([d, v]) => summary.push([d, Math.round(v.pnl), v.n, v.w, v.l]));
  const ws2 = XLSX.utils.aoa_to_sheet(summary);
  ws2['!cols'] = [{ wch: 28 }, { wch: 14 }, { wch: 10 }, { wch: 8 }, { wch: 8 }];
  XLSX.utils.book_append_sheet(wb, ws2, 'Summary');
  XLSX.utils.book_append_sheet(wb, ws, 'All Trades');
  XLSX.writeFile(wb, `MCX_Crude_Journal_${selMonth}.xlsx`);
}

// ── AI ──
async function askAI(custom) {
  const input = custom || document.getElementById('ai-in').value.trim();
  if (!input) { alert('Enter a question.'); return; }
  const box = document.getElementById('ai-resp');
  box.style.color = '#5a5e73'; box.textContent = '⏳ Thinking...';
  const ctx = trades.length ? `Trader has ${trades.length} trades. Recent 5: ${trades.slice(0, 5).map(t => `${t.date} ${t.direction} ₹${t.entry}→${t.exit || 'open'} CPR:${t.cprPos} MA:${t.maSignal} ${t.result}${t.pnl !== null ? ' ₹' + Math.round(t.pnl) : ''}${t.remarks ? ' Remark:' + t.remarks : ''}`).join('; ')}` : 'No trades yet.';
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 1000, system: `You are an experienced MCX Crude Oil day trader and mentor specializing in CPR and EMA strategies on the Indian commodity market. Give practical, direct, actionable advice under 250 words. Trader context: ${ctx}`, messages: [{ role: 'user', content: input }] })
    });
    const data = await res.json();
    box.style.color = ''; box.textContent = data.content?.map(i => i.text || '').join('') || 'No response.';
  } catch (e) { box.style.color = ''; box.textContent = '❌ Error. Check internet and try again.'; }
}

function qp(text) {
  document.getElementById('ai-in').value = text;
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelector('[data-tab="ai"]').classList.add('active');
  document.getElementById('panel-ai').classList.add('active');
  askAI(text);
}

// ── PWA ──
function setupPWA() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferredPrompt = e;
    const b = document.getElementById('install-banner'); if (b) b.style.display = 'flex';
  });
}

function installApp() {
  if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt.userChoice.then(() => { deferredPrompt = null; }); }
}
