// ── Supabase Database Layer ──
// Handles all cloud sync operations

const DB_HEADERS = {
  'Content-Type': 'application/json',
  'apikey': SUPABASE_ANON_KEY,
  'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
  'Prefer': 'return=representation'
};

// Set sync status indicator
function setSyncStatus(status) {
  const el = document.getElementById('sync-status');
  if (!el) return;
  if (status === 'syncing') { el.textContent = '🔄'; el.title = 'Syncing...'; }
  else if (status === 'ok') { el.textContent = '✅'; el.title = 'Synced to cloud'; }
  else if (status === 'offline') { el.textContent = '📴'; el.title = 'Offline — saved locally'; }
  else if (status === 'error') { el.textContent = '⚠️'; el.title = 'Sync error — check connection'; }
}

// ── Fetch all trades from Supabase ──
async function dbFetchTrades() {
  setSyncStatus('syncing');
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/trades?user_id=eq.${encodeURIComponent(USER_ID)}&order=id.desc`,
      { headers: DB_HEADERS }
    );
    if (!res.ok) throw new Error('Fetch failed');
    const rows = await res.json();
    setSyncStatus('ok');
    // Convert DB rows back to app format
    return rows.map(r => ({
      id: r.id,
      date: r.date,
      time: r.time,
      direction: r.direction,
      lotType: r.lot_type,
      lots: r.lots,
      entry: r.entry,
      sl: r.sl,
      target: r.target,
      exit: r.exit,
      exitReason: r.exit_reason,
      cprPos: r.cpr_pos,
      maSignal: r.ma_signal,
      marketType: r.market_type,
      emotion: r.emotion,
      nymex: r.nymex,
      usdinr: r.usdinr,
      notes: r.notes,
      remarks: r.remarks,
      result: r.result,
      pnl: r.pnl,
      screenshot: r.screenshot
    }));
  } catch (e) {
    setSyncStatus('offline');
    // Fall back to localStorage
    try {
      const local = localStorage.getItem('mcx_trades_local');
      return local ? JSON.parse(local) : [];
    } catch { return []; }
  }
}

// ── Save a single trade to Supabase ──
async function dbSaveTrade(t) {
  setSyncStatus('syncing');
  // Also save to localStorage as backup
  try {
    const local = JSON.parse(localStorage.getItem('mcx_trades_local') || '[]');
    const exists = local.findIndex(x => x.id === t.id);
    if (exists >= 0) local[exists] = t; else local.unshift(t);
    localStorage.setItem('mcx_trades_local', JSON.stringify(local));
  } catch (e) {}

  try {
    const row = {
      id: t.id,
      user_id: USER_ID,
      date: t.date,
      time: t.time,
      direction: t.direction,
      lot_type: t.lotType,
      lots: t.lots,
      entry: t.entry,
      sl: t.sl,
      target: t.target,
      exit: t.exit || null,
      exit_reason: t.exitReason || null,
      cpr_pos: t.cprPos,
      ma_signal: t.maSignal,
      market_type: t.marketType,
      emotion: t.emotion,
      nymex: t.nymex,
      usdinr: t.usdinr,
      notes: t.notes || null,
      remarks: t.remarks || null,
      result: t.result,
      pnl: t.pnl || null,
      screenshot: t.screenshot || null
    };
    const res = await fetch(`${SUPABASE_URL}/rest/v1/trades`, {
      method: 'POST',
      headers: { ...DB_HEADERS, 'Prefer': 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify(row)
    });
    if (!res.ok) throw new Error('Save failed');
    setSyncStatus('ok');
    return true;
  } catch (e) {
    setSyncStatus('offline');
    return false;
  }
}

// ── Update remarks for a trade ──
async function dbUpdateRemarks(id, remarks) {
  // Update locally first
  try {
    const local = JSON.parse(localStorage.getItem('mcx_trades_local') || '[]');
    const t = local.find(x => x.id === id);
    if (t) { t.remarks = remarks; localStorage.setItem('mcx_trades_local', JSON.stringify(local)); }
  } catch (e) {}

  try {
    await fetch(
      `${SUPABASE_URL}/rest/v1/trades?id=eq.${id}&user_id=eq.${encodeURIComponent(USER_ID)}`,
      {
        method: 'PATCH',
        headers: DB_HEADERS,
        body: JSON.stringify({ remarks })
      }
    );
    setSyncStatus('ok');
  } catch (e) {
    setSyncStatus('offline');
  }
}

// ── Sync any offline trades to cloud ──
async function syncOfflineTrades() {
  try {
    const local = JSON.parse(localStorage.getItem('mcx_trades_local') || '[]');
    if (!local.length) return;
    const cloud = await dbFetchTrades();
    const cloudIds = new Set(cloud.map(t => t.id));
    const pending = local.filter(t => !cloudIds.has(t.id));
    for (const t of pending) {
      await dbSaveTrade(t);
    }
  } catch (e) {}
}
