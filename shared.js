// Shared by the popup and the content script.

const LIKES_URL = 'https://www.instagram.com/your_activity/interactions/likes/';

// Settings come from user input / storage, so always clamp them into safe ranges.
// The 1-second delay floor keeps the extension from ever firing actions back-to-back.
function normalizeSettings(raw = {}) {
  raw = raw && typeof raw === 'object' ? raw : {};
  const num = (v, fallback) => (v === '' || v == null || !Number.isFinite(Number(v)) ? fallback : Number(v));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const batchSize = clamp(Math.round(num(raw.batchSize, 20)), 1, 100);
  const minDelay = clamp(num(raw.minDelay, 3), 1, 600);
  const maxDelay = clamp(num(raw.maxDelay, 8), minDelay, 600);
  const maxPerRun = clamp(Math.round(num(raw.maxPerRun, 0)), 0, Number.MAX_SAFE_INTEGER); // 0 = no limit
  return { batchSize, minDelay, maxDelay, maxPerRun };
}

// Bounded telemetry: no post URLs, usernames or unbounded history.
function appendBatch(history, count, at = Date.now()) {
  return [...(Array.isArray(history) ? history : []), { count, at }].slice(-30);
}

function progressView(state = {}, settings = {}) {
  const removed = Math.max(0, Number(state.removed) || 0);
  const limit = normalizeSettings(settings).maxPerRun;
  const batches = (Array.isArray(state.batches) ? state.batches : [])
    .filter((b) => b && Number.isFinite(b.count) && b.count > 0 && Number.isFinite(b.at)).slice(-30);
  return { removed, limit, percent: limit ? Math.min(100, removed / limit * 100) : null,
    batches, recent: batches.reduce((sum, b) => sum + b.count, 0) };
}
