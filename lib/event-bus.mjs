import fs from 'node:fs';
import path from 'node:path';
import { atomicWriteJsonSync, ensureDir } from './fs-util.mjs';

export const EVENT_BRIDGE_FILE = 'event-bridge.json';
export const EVENTS_STATE_FILE = 'events-state.json';

export const LIFECYCLE_HOOKS = Object.freeze([
  'onContextChange',
  'onQuotaReset',
  'onSessionStart',
  'onThemeChange',
  'onCostTick',
  'onBranchChange',
  'onPilotDispatch',
]);

const HOOK_SET = new Set(LIFECYCLE_HOOKS);

export function isKnownHook(hook) {
  return typeof hook === 'string' && HOOK_SET.has(hook);
}

export function eventBridgePath(dataDir) {
  return path.join(dataDir, EVENT_BRIDGE_FILE);
}

export function eventsStatePath(dataDir) {
  return path.join(dataDir, EVENTS_STATE_FILE);
}

export function createEventBus({ dataDir, onPublish = null, log = () => {} } = {}) {
  const stateFile = dataDir ? eventsStatePath(dataDir) : '';
  const bridgeFile = dataDir ? eventBridgePath(dataDir) : '';
  const events = new Map();

  if (stateFile && fs.existsSync(stateFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      const src = parsed && typeof parsed.events === 'object' && parsed.events ? parsed.events : {};
      for (const [hook, entry] of Object.entries(src)) {
        if (!isKnownHook(hook) || !entry || typeof entry !== 'object') continue;
        events.set(hook, {
          hook,
          payload: entry.payload && typeof entry.payload === 'object' ? entry.payload : {},
          updatedAtMs: Number(entry.updatedAtMs) || Date.now(),
        });
      }
    } catch { /* ignore corrupt snapshot */ }
  }

  function persistState() {
    if (!stateFile) return;
    try {
      ensureDir(dataDir);
      const out = {};
      for (const [k, v] of events.entries()) out[k] = v;
      atomicWriteJsonSync(stateFile, { version: 1, events: out });
    } catch (err) {
      log('event bus persist failed: ' + String(err && err.message || err));
    }
  }

  function publish(hook, payload = {}) {
    if (!isKnownHook(hook)) return null;
    const safePayload = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : { value: payload };
    const entry = {
      hook,
      payload: safePayload,
      updatedAtMs: Date.now(),
    };
    events.set(hook, entry);
    persistState();
    if (typeof onPublish === 'function') {
      try { Promise.resolve(onPublish(entry)).catch(() => {}); } catch { /* ignore */ }
    }
    return entry;
  }

  function get(hook) {
    if (!isKnownHook(hook)) return null;
    return events.get(hook) || null;
  }

  function getAll() {
    const out = {};
    for (const [k, v] of events.entries()) out[k] = v;
    return out;
  }

  function writeBridgeDescriptor({ url, token, pid = process.pid } = {}) {
    if (!bridgeFile || !url || !token) return false;
    try {
      ensureDir(dataDir);
      const tmp = bridgeFile + '.' + pid + '.' + Date.now() + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({
        schemaVersion: 1,
        pid,
        url,
        token,
        hooks: [...LIFECYCLE_HOOKS],
        startedAtMs: Date.now(),
      }, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmp, bridgeFile);
      return true;
    } catch (err) {
      log('event bridge write failed: ' + String(err && err.message || err));
      return false;
    }
  }

  function removeOwnBridgeDescriptor(pid = process.pid) {
    if (!bridgeFile || !fs.existsSync(bridgeFile)) return false;
    try {
      const parsed = JSON.parse(fs.readFileSync(bridgeFile, 'utf8'));
      if (parsed && parsed.pid === pid) {
        fs.unlinkSync(bridgeFile);
        return true;
      }
    } catch { /* ignore */ }
    return false;
  }

  return {
    hooks: LIFECYCLE_HOOKS,
    publish,
    get,
    getAll,
    writeBridgeDescriptor,
    removeOwnBridgeDescriptor,
  };
}
