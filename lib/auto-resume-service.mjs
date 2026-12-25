import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_AUTO_RESUME_PROMPT,
  resolveAppDataDir,
  readAutoResumeState,
  writeAutoResumeState,
  scanQuotaStoppedTranscripts,
  mergeScannedTasksIntoState,
  evaluateWeeklyReset,
  registerObservedTask,
  acknowledgeAutoResume,
  buildAutoResumeSummary,
  inferGroupFromModelOrText,
} from './quota-auto-resume.mjs';

const LS_TIMEOUT_MS = 4500;
const MEMORY_CACHE_TTL_MS = 15_000;
const DISK_CACHE_MAX_AGE_MS = 30 * 60 * 1000;
const QUOTA_CACHE_FILE = 'quota-cache.json';

function clampFraction(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(1, n));
}

function toPct(frac, decimals = 1) {
  if (frac === null || frac === undefined) return null;
  const pct = Math.max(0, Math.min(100, frac * 100));
  return Number(pct.toFixed(decimals));
}

function parseResetTimeMs(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    const ms = Date.parse(raw.trim());
    return Number.isFinite(ms) ? ms : null;
  }
  if (raw && typeof raw === 'object' && raw.seconds != null) {
    const sec = Number(raw.seconds);
    const nanos = Number(raw.nanos) || 0;
    if (Number.isFinite(sec)) return sec * 1000 + Math.floor(nanos / 1e6);
  }
  return null;
}

function pickRemainingFraction(bucket) {
  if (!bucket || typeof bucket !== 'object') return null;
  if (bucket.remaining?.case === 'remainingFraction') {
    return clampFraction(bucket.remaining.value);
  }
  return clampFraction(bucket.remainingFraction);
}

function normalizeBucket(bucket) {
  const frac = pickRemainingFraction(bucket);
  const resetMs = parseResetTimeMs(bucket?.resetTimeMs ?? bucket?.resetTime);
  const win = bucket?.window === 'weekly' || /weekly/i.test(String(bucket?.bucketId || '')) ? 'weekly' : '5h';
  const remainingPct = toPct(frac, 1);
  return {
    bucketId: String(bucket?.bucketId || ''),
    displayName: String(bucket?.displayName || ''),
    window: win,
    remainingFraction: frac,
    remainingPct,
    resetTime: resetMs ? new Date(resetMs).toISOString() : (typeof bucket?.resetTime === 'string' ? bucket.resetTime : null),
    resetTimeMs: resetMs,
  };
}

export function normalizeQuotaPayload({ groups = [], source = 'antigravity-ls', fetchedAtMs = Date.now() } = {}) {
  const safeGroups = Array.isArray(groups) ? groups : [];
  const geminiGroup = safeGroups.find((g) => /gemini/i.test(String(g?.displayName || '')) || (g?.buckets || []).some((b) => /^gemini-/i.test(String(b?.bucketId || '')))) || safeGroups[0] || null;
  const thirdPartyGroup = safeGroups.find((g) => g !== geminiGroup && (/claude|gpt|3p|anthropic|openai/i.test(String(g?.displayName || '')) || (g?.buckets || []).some((b) => /^3p-/i.test(String(b?.bucketId || ''))))) || null;

  const gemBuckets = (geminiGroup?.buckets || []).map((b) => normalizeBucket(b));
  const tpBuckets = (thirdPartyGroup?.buckets || []).map((b) => normalizeBucket(b));

  const gem5h = gemBuckets.find((b) => b.window === '5h' || /5h/i.test(b.bucketId)) || null;
  const gemWeekly = gemBuckets.find((b) => b.window === 'weekly' || /weekly/i.test(b.bucketId)) || null;
  const tp5h = tpBuckets.find((b) => b.window === '5h' || /5h/i.test(b.bucketId)) || null;
  const tpWeekly = tpBuckets.find((b) => b.window === 'weekly' || /weekly/i.test(b.bucketId)) || null;

  return {
    ok: Boolean(gem5h || gemWeekly || tp5h || tpWeekly),
    source,
    fetchedAtMs,
    fetchedAt: new Date(fetchedAtMs).toISOString(),
    gemini: {
      displayName: String(geminiGroup?.displayName || 'Gemini Models'),
      h5: gem5h,
      weekly: gemWeekly,
    },
    thirdParty: {
      displayName: String(thirdPartyGroup?.displayName || 'Claude and GPT models'),
      h5: tp5h,
      weekly: tpWeekly,
    },
  };
}

function readDiskCache(dataDir) {
  if (!dataDir) return null;
  const file = path.join(dataDir, QUOTA_CACHE_FILE);
  try {
    if (!fs.existsSync(file)) return null;
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || !parsed.ok) return null;
    const age = Date.now() - (Number(parsed.fetchedAtMs) || 0);
    if (age > DISK_CACHE_MAX_AGE_MS) return null;
    return { ...parsed, stale: age > 90_000 };
  } catch {
    return null;
  }
}

function writeDiskCache(dataDir, normalized) {
  if (!dataDir || !normalized || !normalized.ok) return;
  const file = path.join(dataDir, QUOTA_CACHE_FILE);
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(normalized, null, 2), 'utf8');
    fs.renameSync(tmp, file);
  } catch { /* ignore cache write errors */ }
}

async function callLsJson(lsAddress, csrfToken, method, payload = {}, fetchImpl = globalThis.fetch) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), LS_TIMEOUT_MS);
  try {
    const res = await fetchImpl(`http://${lsAddress}/exa.language_server_pb.LanguageServerService/${method}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-codeium-csrf-token': csrfToken,
      },
      body: JSON.stringify(payload && typeof payload === 'object' ? payload : {}),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`LS ${method} HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function createAutoResumeService({
  dataDir,
  appDataDir,
  getConfig = () => ({}),
  env = process.env,
  fetchImpl = globalThis.fetch,
  log = () => {},
} = {}) {
  const resolvedAppDataDir = resolveAppDataDir(appDataDir || env?.ANTIGRAVITY_APP_DATA_DIR);
  let memoryCache = { at: 0, data: null };
  let inflightFetch = null;

  function getSettings() {
    const cfg = getConfig() || {};
    const promptRaw = typeof cfg.autoResumePrompt === 'string' ? cfg.autoResumePrompt.trim() : '';
    return {
      autoResumeOnWeeklyReset: cfg.autoResumeOnWeeklyReset !== false,
      autoResumePrompt: promptRaw ? promptRaw.slice(0, 200) : DEFAULT_AUTO_RESUME_PROMPT,
    };
  }

  async function fetchQuota({ force = false, forceRefresh = false } = {}) {
    const now = Date.now();
    const bypass = Boolean(force || forceRefresh);
    if (!bypass && memoryCache.data && now - memoryCache.at < MEMORY_CACHE_TTL_MS) {
      return memoryCache.data;
    }
    if (!bypass && inflightFetch) return inflightFetch;

    const run = (async () => {
      const lsAddress = String(env?.ANTIGRAVITY_LS_ADDRESS || process.env.ANTIGRAVITY_LS_ADDRESS || '').trim();
      const csrfToken = String(env?.ANTIGRAVITY_CSRF_TOKEN || process.env.ANTIGRAVITY_CSRF_TOKEN || '').trim();
      if (lsAddress && csrfToken) {
        try {
          const payload = forceRefresh ? { forceRefresh: true } : {};
          const quotaRes = await callLsJson(lsAddress, csrfToken, 'RetrieveUserQuotaSummary', payload, fetchImpl);
          const normalized = normalizeQuotaPayload({
            groups: quotaRes?.response?.groups || [],
            source: 'antigravity-ls',
            fetchedAtMs: Date.now(),
          });
          if (normalized.ok) {
            if (normalized.fetchedAtMs >= memoryCache.at) {
              memoryCache = { at: normalized.fetchedAtMs, data: normalized };
            }
            writeDiskCache(dataDir, normalized);
            return normalized;
          }
        } catch (err) {
          log('auto-resume quota query failed: ' + String(err && err.message || err));
          const fallback = readDiskCache(dataDir);
          if (fallback) return { ...fallback, stale: true };
          return { ok: false, source: 'antigravity-ls', error: 'quota_unavailable', fetchedAtMs: Date.now() };
        }
      }
      const disk = readDiskCache(dataDir);
      if (disk) {
        memoryCache = { at: disk.fetchedAtMs || Date.now(), data: disk };
        return disk;
      }
      return { ok: false, source: 'unavailable', error: 'quota_unavailable', fetchedAtMs: Date.now() };
    })();

    inflightFetch = run;
    try {
      return await run;
    } finally {
      if (inflightFetch === run) inflightFetch = null;
    }
  }

  function getSummary({ nowMs = Date.now() } = {}) {
    const state = readAutoResumeState({ dataDir });
    return buildAutoResumeSummary(state, getSettings(), nowMs);
  }

  function evaluateWithQuota(quota, { forceScan = false, nowMs = Date.now() } = {}) {
    let state = readAutoResumeState({ dataDir });
    if (forceScan || !state.lastScanAtMs || nowMs - state.lastScanAtMs > 15_000) {
      const scanned = scanQuotaStoppedTranscripts(resolvedAppDataDir, nowMs);
      state = mergeScannedTasksIntoState(state, scanned, nowMs);
    }
    const evalRes = quota && quota.ok
      ? evaluateWeeklyReset(quota, state, nowMs)
      : { state: { ...state, lastEvaluationAtMs: nowMs }, resetTriggered: false, events: [] };
    const saved = writeAutoResumeState(evalRes.state, { dataDir });
    return {
      ok: true,
      resetTriggered: evalRes.resetTriggered,
      events: evalRes.events,
      quotaOk: Boolean(quota && quota.ok),
      summary: buildAutoResumeSummary(saved, getSettings(), nowMs),
    };
  }

  async function evaluate({ forceScan = false, forceQuota = false, nowMs = Date.now() } = {}) {
    const quota = await fetchQuota({ force: forceQuota, forceRefresh: forceQuota });
    return evaluateWithQuota(quota, { forceScan, nowMs });
  }

  function saveQuotaSnapshot(payload = {}, { nowMs = Date.now() } = {}) {
    const groups = Array.isArray(payload?.groups)
      ? payload.groups
      : (Array.isArray(payload?.response?.groups) ? payload.response.groups : []);
    const normalized = normalizeQuotaPayload({
      groups,
      source: 'antigravity-renderer',
      fetchedAtMs: nowMs,
    });
    if (normalized.ok) {
      memoryCache = { at: nowMs, data: normalized };
      writeDiskCache(dataDir, normalized);
    }
    return evaluateWithQuota(normalized, { forceScan: false, nowMs });
  }

  function reportTask({ taskKey, cid = null, group, model = '', text = '', source = 'cdp', nowMs = Date.now() } = {}) {
    const resolvedGroup = group === 'thirdParty' || group === 'gemini'
      ? group
      : inferGroupFromModelOrText(model, text);
    let state = readAutoResumeState({ dataDir });
    state = registerObservedTask(state, { taskKey, cid, group: resolvedGroup, source, nowMs });
    const saved = writeAutoResumeState(state, { dataDir });
    return {
      ok: true,
      summary: buildAutoResumeSummary(saved, getSettings(), nowMs),
    };
  }

  function ackTask({
    taskKey,
    cid = null,
    group = 'gemini',
    resetEventId,
    ok = true,
    strategy,
    method,
    message,
    error,
    nowMs = Date.now(),
  } = {}) {
    let state = readAutoResumeState({ dataDir });
    state = acknowledgeAutoResume(state, {
      taskKey,
      cid,
      group,
      resetEventId,
      ok: Boolean(ok),
      strategy: strategy || method || 'unknown',
      message: message || error || '',
      nowMs,
    });
    const saved = writeAutoResumeState(state, { dataDir });
    return {
      ok: true,
      summary: buildAutoResumeSummary(saved, getSettings(), nowMs),
    };
  }

  async function trigger({ forceScan = true, forceQuota = true, nowMs = Date.now() } = {}) {
    return evaluate({ forceScan, forceQuota, nowMs });
  }

  return {
    getSettings,
    fetchQuota,
    getSummary,
    saveQuotaSnapshot,
    evaluate,
    reportTask,
    ackTask,
    trigger,
  };
}
