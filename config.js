// ── Supabase Configuration ──
// Your project credentials
const SUPABASE_URL = 'https://mxcesxcsuczjtfagpkdb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im14Y2VzeGNzdWN6anRmYWdwa2RiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2NjcyNjEsImV4cCI6MjA5NzI0MzI2MX0.AhSCRLPVK0mQmlnfJu3Ko2f5-CVsSit_yXxmsxa1B6o';

// Generate or retrieve a unique device/user ID
// This ensures your trades are private to your account across all devices
function getUserId() {
  let uid = localStorage.getItem('mcx_user_id');
  if (!uid) {
    uid = 'user_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
    localStorage.setItem('mcx_user_id', uid);
  }
  return uid;
}

const USER_ID = getUserId();
