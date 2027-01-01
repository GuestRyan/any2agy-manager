import fs from 'node:fs';
import path from 'node:path';
import { atomicWriteJsonSync, ensureDir } from './fs-util.mjs';

export const RELOAD_BRIDGE_FILE = 'reload-bridge.json';
export const LAST_SCHEDULED_RELOAD_FILE = 'last-scheduled-reload.json';
export const VALID_RELOAD_MODES = new Set(['plugins', 'page', 'app']);

const LOOPBACK_HOST_RE = /^(?:127\.0\.0\.1|localhost|\[::1\]):([1-9][0-9]{0,4})$/i;
const TERMINAL_STATUSES = new Set(['triggered', 'failed', 'cancelled', 'expired']);

export function reloadBridgePath(dataDir) {
  return path.join(dataDir, RELOAD_BRIDGE_FILE);
}

export function lastScheduledReloadPath(dataDir) {
  return path.join(dataDir, LAST_SCHEDULED_RELOAD_FILE);
}

export function isLoopbackAddress(lsAddress) {
  if (typeof lsAddress !== 'string') return false;
  const trimmed = lsAddress.trim();
  const match = LOOPBACK_HOST_RE.exec(trimmed);
  if (!match) return false;
  const port = Number(match[1]);
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

export function isActiveRunState(runState) {
  const s = String(runState || '').trim();
  return Boolean(s && s !== 'RUN_STATE_IDLE');
}

function isLoopbackUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' && isLoopbackAddress(parsed.host);
  } catch {
    return false;
  }
}

export function writeReloadBridgeDescriptor({ dataDir, url, token, pid = process.pid } = {}) {
  if (!dataDir || !url || !token || !isLoopbackUrl(url)) return false;
  const target = reloadBridgePath(dataDir);
  try {
    ensureDir(dataDir);
    const payload = {
      schemaVersion: 1,
      pid: Number(pid) || process.pid,
      url: String(url).trim().replace(/\/+$/, ''),
      token: String(token),
      startedAtMs: Date.now(),
    };
    const tmp = target + '.' + process.pid + '.' + Date.now() + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, target);
    return true;
  } catch {
    return false;
  }
}

export function readReloadBridgeDescriptor(dataDir) {
  if (!dataDir) return null;
  const target = reloadBridgePath(dataDir);
  try {
    if (!fs.existsSync(target)) return null;
    const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    const url = typeof parsed.url === 'string' ? parsed.url.trim().replace(/\/+$/, '') : '';
    const token = typeof parsed.token === 'string' ? parsed.token.trim() : '';
    const pid = Number(parsed.pid);
    if (!url || !token || !isLoopbackUrl(url) || !Number.isInteger(pid) || pid <= 0) return null;
    return {
      pid,
      url,
      token,
      startedAtMs: Number(parsed.startedAtMs) || 0,
    };
  } catch {
    return null;
  }
}

export function removeOwnReloadBridgeDescriptor({ dataDir, pid = process.pid } = {}) {
  if (!dataDir) return false;
  const target = reloadBridgePath(dataDir);
  try {
    if (!fs.existsSync(target)) return false;
    const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
    if (parsed && Number(parsed.pid) === Number(pid)) {
      fs.unlinkSync(target);
      return true;
    }
  } catch { /* ignore */ }
  return false;
}

export function readLastScheduledReload(dataDir) {
  if (!dataDir) return null;
  const target = lastScheduledReloadPath(dataDir);
  try {
    if (!fs.existsSync(target)) return null;
    const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function readLastRestartReceipt(dataDir) {
  if (!dataDir) return null;
  const target = path.join(dataDir, 'last-restart.json');
  try {
    if (!fs.existsSync(target)) return null;
    const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeLastScheduledReload(dataDir, snapshot) {
  if (!dataDir || !snapshot) return;
  try {
    ensureDir(dataDir);
    atomicWriteJsonSync(lastScheduledReloadPath(dataDir), snapshot);
  } catch { /* ignore disk write errors */ }
}

function toConversationSummary(conv, { callerConversationId = '', isChild = false, parentId = null } = {}) {
  const id = String(conv?.id || '').trim();
  return {
    id,
    runState: String(conv?.state?.runState || '').trim(),
    title: String(conv?.annotations?.title || conv?.state?.summary || '').slice(0, 80),
    isCaller: Boolean(callerConversationId && id === callerConversationId),
    isChild: Boolean(isChild),
    parentId: parentId || conv?.metadata?.parentConversationId || null,
    updateTime: conv?.state?.updateTime || null,
  };
}

function parseTimeMs(value) {
  if (!value) return 0;
  const ms = Date.parse(String(value));
  return Number.isFinite(ms) ? ms : 0;
}

async function callConversationRpc({ lsAddress, csrfToken, method, body, timeoutMs, fetchImpl }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (typeof timer.unref === 'function') timer.unref();
  try {
    const res = await fetchImpl(`http://${lsAddress}/product.v1.ConversationService/${method}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'x-antigravity-csrf-token': csrfToken,
      },
      body: JSON.stringify(body || {}),
      signal: controller.signal,
    });
    const rawText = await res.text();
    let json = null;
    if (rawText) {
      try { json = JSON.parse(rawText); } catch { json = null; }
    }
    return { ok: res.ok, status: res.status, json, rawText };
  } catch (err) {
    const msg = err && err.name === 'AbortError' ? 'timeout' : String(err && err.message || err);
    return { ok: false, status: 0, json: null, error: msg };
  } finally {
    clearTimeout(timer);
  }
}

export async function queryActiveConversations({
  lsAddress,
  csrfToken,
  callerConversationId = '',
  checkChildren = true,
  maxPages = 5,
  recentChildWindowMs = 24 * 3600 * 1000,
  timeoutMs = 4000,
  fetchImpl = globalThis.fetch,
} = {}) {
  const addr = typeof lsAddress === 'string' ? lsAddress.trim() : '';
  const token = typeof csrfToken === 'string' ? csrfToken.trim() : '';
  const callerId = typeof callerConversationId === 'string' ? callerConversationId.trim() : '';
  if (!isLoopbackAddress(addr)) {
    return { ok: false, error: 'invalid_ls_address', message: 'ANTIGRAVITY_LS_ADDRESS 必须为本机回环地址 (host:port)' };
  }
  if (!token) {
    return { ok: false, error: 'missing_credentials', message: '缺少 ANTIGRAVITY_CSRF_TOKEN 环境变量' };
  }
  if (typeof fetchImpl !== 'function') {
    return { ok: false, error: 'conversation_service_error', message: '当前环境不支持 fetch' };
  }

  const seenTop = new Map();
  const activeMap = new Map();
  let pageToken = '';
  const pageLimit = Math.max(1, Math.min(20, Number(maxPages) || 5));

  for (let page = 0; page < pageLimit; page++) {
    const reqBody = { pageSize: 100, includeArchived: true };
    if (pageToken) reqBody.pageToken = pageToken;
    const rpc = await callConversationRpc({
      lsAddress: addr,
      csrfToken: token,
      method: 'ListConversations',
      body: reqBody,
      timeoutMs,
      fetchImpl,
    });
    if (!rpc.ok || !rpc.json || typeof rpc.json !== 'object') {
      const reason = rpc.error || ('HTTP ' + rpc.status);
      return { ok: false, error: 'conversation_service_error', message: 'ListConversations 失败: ' + reason };
    }
    const list = Array.isArray(rpc.json.conversations) ? rpc.json.conversations : [];
    for (const conv of list) {
      if (!conv || typeof conv !== 'object') continue;
      const id = String(conv.id || '').trim();
      if (!id || seenTop.has(id)) continue;
      seenTop.set(id, conv);
      if (isActiveRunState(conv?.state?.runState)) {
        activeMap.set(id, toConversationSummary(conv, { callerConversationId: callerId, isChild: false }));
      }
    }
    const nextToken = typeof rpc.json.nextPageToken === 'string' ? rpc.json.nextPageToken.trim() : '';
    if (!nextToken || nextToken === pageToken) break;
    pageToken = nextToken;
  }

  let totalScanned = seenTop.size;

  if (callerId) {
    const rpc = await callConversationRpc({
      lsAddress: addr,
      csrfToken: token,
      method: 'GetConversation',
      body: { conversationId: callerId },
      timeoutMs,
      fetchImpl,
    });
    if (rpc.ok && rpc.json && typeof rpc.json === 'object') {
      const conv = rpc.json.conversation && typeof rpc.json.conversation === 'object' ? rpc.json.conversation : rpc.json;
      const cid = String(conv?.id || callerId).trim();
      if (cid && !seenTop.has(cid)) totalScanned += 1;
      if (isActiveRunState(conv?.state?.runState)) {
        activeMap.set(cid, toConversationSummary({ ...conv, id: cid }, { callerConversationId: callerId, isChild: false }));
      }
    } else if (rpc.status !== 404) {
      const reason = rpc.error || ('HTTP ' + rpc.status);
      return { ok: false, error: 'conversation_service_error', message: 'GetConversation 失败: ' + reason };
    }
  }

  if (checkChildren) {
    const cutoff = Date.now() - Math.max(0, Number(recentChildWindowMs) || 0);
    const candidates = [...seenTop.values()]
      .filter((conv) => !conv?.metadata?.parentConversationId)
      .filter((conv) => {
        if (callerId && conv.id === callerId) return true;
        const ts = parseTimeMs(conv?.state?.updateTime);
        return recentChildWindowMs <= 0 || ts === 0 || ts >= cutoff;
      })
      .sort((a, b) => parseTimeMs(b?.state?.updateTime) - parseTimeMs(a?.state?.updateTime))
      .slice(0, 15)
      .map((conv) => String(conv.id || '').trim())
      .filter(Boolean);
    if (callerId && !candidates.includes(callerId)) {
      candidates.unshift(callerId);
    }

    for (let i = 0; i < candidates.length; i += 5) {
      const batch = candidates.slice(i, i + 5);
      const results = await Promise.all(batch.map((parentId) => callConversationRpc({
        lsAddress: addr,
        csrfToken: token,
        method: 'ListConversations',
        body: { pageSize: 50, parentConversationId: parentId, includeArchived: true },
        timeoutMs,
        fetchImpl,
      }).then((rpc) => ({ parentId, rpc }))));
      for (const { parentId, rpc } of results) {
        if (!rpc.ok || !rpc.json || typeof rpc.json !== 'object') {
          const reason = rpc.error || ('HTTP ' + rpc.status);
          return { ok: false, error: 'conversation_service_error', message: '子会话查询失败: ' + reason };
        }
        const children = Array.isArray(rpc.json.conversations) ? rpc.json.conversations : [];
        for (const ch of children) {
          if (!ch || typeof ch !== 'object') continue;
          const chId = String(ch.id || '').trim();
          if (!chId) continue;
          totalScanned += 1;
          if (isActiveRunState(ch?.state?.runState)) {
            activeMap.set(chId, toConversationSummary(ch, { callerConversationId: callerId, isChild: true, parentId }));
          }
        }
      }
    }
  }

  const activeConversations = [...activeMap.values()];
  return {
    ok: true,
    checkedAt: new Date().toISOString(),
    totalScanned,
    activeCount: activeConversations.length,
    activeConversations,
  };
}

function clampInt(raw, min, max, fallback) {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function createIdleReloadScheduler({
  dataDir = '',
  reloadController = null,
  queryActive = queryActiveConversations,
  log = () => {},
  now = Date.now,
  minSettleMs = 2000,
  defaultSettleMs = 4000,
  minPollMs = 500,
  defaultPollMs = 1500,
  defaultTimeoutMs = 600_000,
} = {}) {
  let current = null;
  let lastSnapshot = null;
  let secretCreds = null;
  let timer = null;
  let ticking = false;
  let seq = 0;

  function clearTimer() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function publicView(entry) {
    if (!entry) return null;
    return {
      id: entry.id,
      mode: entry.mode,
      status: entry.status,
      reason: entry.reason,
      createdAt: entry.createdAt,
      expiresAt: entry.expiresAt,
      pollIntervalMs: entry.pollIntervalMs,
      settleMs: entry.settleMs,
      timeoutMs: entry.timeoutMs,
      checks: entry.checks,
      consecutiveIdleChecks: entry.consecutiveIdleChecks,
      idleSince: entry.idleSinceMs ? new Date(entry.idleSinceMs).toISOString() : null,
      lastCheckAt: entry.lastCheckAt,
      lastActiveCount: entry.lastActiveCount,
      lastActiveConversations: entry.lastActiveConversations,
      lastError: entry.lastError,
      triggeredAt: entry.triggeredAt,
      finishedAt: entry.finishedAt,
      waitedMs: entry.waitedMs,
      result: entry.result,
    };
  }

  function persist(entry) {
    const view = publicView(entry);
    lastSnapshot = view;
    writeLastScheduledReload(dataDir, view);
    return view;
  }

  function finish(entry, nextStatus, extra = {}) {
    clearTimer();
    secretCreds = null;
    entry.status = nextStatus;
    Object.assign(entry, extra);
    if (!entry.finishedAt && TERMINAL_STATUSES.has(nextStatus)) {
      entry.finishedAt = new Date(now()).toISOString();
    }
    const snap = persist(entry);
    if (current === entry) current = null;
    return snap;
  }

  async function tick() {
    if (!current || ticking || !secretCreds) return;
    const entry = current;
    const creds = secretCreds;
    ticking = true;
    try {
      const ts = now();
      if (ts >= entry.expiresAtMs) {
        finish(entry, 'expired', { waitedMs: Math.max(0, ts - entry.createdAtMs), lastError: '等待无活跃对话超时' });
        return;
      }
      const res = await queryActive({
        lsAddress: creds.lsAddress,
        csrfToken: creds.csrfToken,
        callerConversationId: creds.callerConversationId,
        checkChildren: creds.checkChildren,
      });
      if (current !== entry) return;
      const checkNow = now();
      entry.checks += 1;
      entry.lastCheckAt = new Date(checkNow).toISOString();

      if (!res || !res.ok) {
        entry.idleSinceMs = null;
        entry.consecutiveIdleChecks = 0;
        entry.lastError = String((res && res.message) || 'conversation_service_error').slice(0, 200);
        persist(entry);
        return;
      }

      entry.lastError = null;
      entry.lastActiveCount = Number(res.activeCount) || 0;
      entry.lastActiveConversations = Array.isArray(res.activeConversations) ? res.activeConversations.slice(0, 20) : [];

      if (entry.lastActiveCount > 0) {
        entry.idleSinceMs = null;
        entry.consecutiveIdleChecks = 0;
        persist(entry);
        return;
      }

      if (entry.idleSinceMs === null) {
        entry.idleSinceMs = checkNow;
        entry.consecutiveIdleChecks = 1;
      } else {
        entry.consecutiveIdleChecks += 1;
      }

      const settledEnough = (checkNow - entry.idleSinceMs) >= entry.settleMs
        && (entry.consecutiveIdleChecks >= 2 || entry.settleMs === 0);

      if (!settledEnough) {
        persist(entry);
        return;
      }

      clearTimer();
      secretCreds = null;
      entry.status = 'executing';
      entry.triggeredAt = new Date(checkNow).toISOString();
      entry.waitedMs = Math.max(0, checkNow - entry.createdAtMs);
      persist(entry);

      let execRes = null;
      try {
        execRes = reloadController && typeof reloadController.execute === 'function'
          ? await reloadController.execute(entry.mode)
          : { ok: false, error: 'reload_not_configured', message: 'reloadController 未配置' };
      } catch (err) {
        execRes = { ok: false, error: 'reload_failed', message: String(err && err.message || err) };
      }
      const ok = Boolean(execRes && execRes.ok);
      finish(entry, ok ? 'triggered' : 'failed', {
        result: execRes,
        lastError: ok ? null : String((execRes && execRes.message) || 'reload_failed').slice(0, 200),
      });
    } catch (err) {
      log('idle reload scheduler tick error: ' + String(err && err.message || err));
      if (current === entry) {
        entry.idleSinceMs = null;
        entry.consecutiveIdleChecks = 0;
        entry.lastError = String(err && err.message || err).slice(0, 200);
        persist(entry);
      }
    } finally {
      ticking = false;
    }
  }

  async function schedule(params = {}) {
    const mode = params.mode === undefined ? 'app' : String(params.mode || '').trim().toLowerCase();
    if (!VALID_RELOAD_MODES.has(mode)) {
      return { ok: false, error: 'invalid_mode', message: '不支持的重载模式: ' + String(params.mode) };
    }
    const lsAddress = typeof params.lsAddress === 'string' ? params.lsAddress.trim() : '';
    const csrfToken = typeof params.csrfToken === 'string' ? params.csrfToken.trim() : '';
    if (!isLoopbackAddress(lsAddress)) {
      return { ok: false, error: 'invalid_ls_address', message: 'lsAddress 必须为本机回环地址 (host:port)' };
    }
    if (!csrfToken) {
      return { ok: false, error: 'missing_credentials', message: '缺少 csrfToken 凭据' };
    }
    const callerConversationId = typeof params.callerConversationId === 'string' ? params.callerConversationId.trim() : '';
    const checkChildren = params.checkChildren !== false;

    const probe = await queryActive({
      lsAddress,
      csrfToken,
      callerConversationId,
      checkChildren,
    });
    if (!probe || !probe.ok) {
      return {
        ok: false,
        error: 'conversation_service_unreachable',
        message: String((probe && probe.message) || '无法连接 ConversationService'),
      };
    }

    if (current) {
      finish(current, 'cancelled', { lastError: 'superseded_by_new_schedule' });
    }

    const createdAtMs = now();
    const pollIntervalMs = clampInt(params.pollIntervalMs, minPollMs, 10_000, defaultPollMs);
    const settleMs = clampInt(params.settleMs, minSettleMs, 60_000, defaultSettleMs);
    const timeoutMs = clampInt(params.timeoutMs, 5_000, 3_600_000, defaultTimeoutMs);
    const activeCount = Number(probe.activeCount) || 0;

    seq += 1;
    const entry = {
      id: `sched-${createdAtMs}-${seq}`,
      mode,
      status: 'waiting_for_idle',
      reason: String(params.reason || '').trim().slice(0, 200),
      createdAtMs,
      createdAt: new Date(createdAtMs).toISOString(),
      expiresAtMs: createdAtMs + timeoutMs,
      expiresAt: new Date(createdAtMs + timeoutMs).toISOString(),
      pollIntervalMs,
      settleMs,
      timeoutMs,
      checks: 1,
      consecutiveIdleChecks: activeCount === 0 ? 1 : 0,
      idleSinceMs: activeCount === 0 ? createdAtMs : null,
      lastCheckAt: new Date(createdAtMs).toISOString(),
      lastActiveCount: activeCount,
      lastActiveConversations: Array.isArray(probe.activeConversations) ? probe.activeConversations.slice(0, 20) : [],
      lastError: null,
      triggeredAt: null,
      finishedAt: null,
      waitedMs: 0,
      result: null,
    };

    current = entry;
    secretCreds = { lsAddress, csrfToken, callerConversationId, checkChildren };
    const view = persist(entry);

    timer = setInterval(() => { tick().catch(() => {}); }, pollIntervalMs);
    if (typeof timer.unref === 'function') timer.unref();

    return { ok: true, scheduled: true, schedule: view };
  }

  function cancel(reason = 'user_cancelled') {
    if (!current) {
      return { ok: true, cancelled: false, schedule: null };
    }
    const snap = finish(current, 'cancelled', {
      lastError: String(reason || 'user_cancelled').slice(0, 200),
    });
    return { ok: true, cancelled: true, schedule: snap };
  }

  function status() {
    return {
      ok: true,
      pending: current ? publicView(current) : null,
      last: lastSnapshot || readLastScheduledReload(dataDir),
      lastRestart: readLastRestartReceipt(dataDir),
    };
  }

  function stop() {
    clearTimer();
    secretCreds = null;
    current = null;
  }

  return { schedule, cancel, status, stop };
}
