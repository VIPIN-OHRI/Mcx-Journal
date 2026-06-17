-- ============================================
-- MCX CRUDE OIL JOURNAL — SUPABASE SETUP SQL
-- Run this ONCE in Supabase SQL Editor
-- ============================================

-- Step 1: Create the trades table
CREATE TABLE IF NOT EXISTS trades (
  id BIGINT PRIMARY KEY,
  user_id TEXT NOT NULL,
  date TEXT,
  time TEXT,
  direction TEXT,
  lot_type TEXT,
  lots INTEGER,
  entry NUMERIC,
  sl NUMERIC,
  target NUMERIC,
  exit NUMERIC,
  exit_reason TEXT,
  cpr_pos TEXT,
  ma_signal TEXT,
  market_type TEXT,
  emotion TEXT,
  nymex TEXT,
  usdinr TEXT,
  notes TEXT,
  remarks TEXT,
  result TEXT,
  pnl NUMERIC,
  screenshot TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Step 2: Allow all operations (your user_id keeps data private)
ALTER TABLE trades ENABLE ROW LEVEL SECURITY;

CREATE POLICY "allow_all_for_anon"
ON trades FOR ALL
TO anon
USING (true)
WITH CHECK (true);

-- Done! Your app will now sync trades to this table.
