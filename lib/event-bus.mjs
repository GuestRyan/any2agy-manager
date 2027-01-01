import fs from 'node:fs';
import path from 'node:path';
import { atomicWriteJsonSync, ensureDir } from './fs-util.mjs';
import { PLUGIN_ID, LEGACY_PLUGIN_ID } from './panel-registry.mjs';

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

// 数据目录仍叫 any2agy-manager 时，同时双写一份描述符到旧目录，保证未升级的读取端不断线。
export function legacyEventBridgeDirs(dataDir) {
  if (!dataDir) return [];
  const resolved = path.resolve(dataDir);
  if (path.basename(resolved) !== PLUGIN_ID) return [];
  return [path.join(path.dirname(resolved), LEGACY_PLUGIN_ID)];
}

export function createEventBus({ dataDir, onPublish = null, log = () => {}, legacyDataDirs = null } = {}) {
  const stateFile = dataDir ? eventsStatePath(dataDir) : '';
  const bridgeFile = dataDir ? eventBridgePath(dataDir) : '';
  const extraLegacyDirs = Array.isArray(legacyDataDirs) ? legacyDataDirs : legacyEventBridgeDirs(dataDir);
  const bridgeFiles = bridgeFile
    ? [bridgeFile, ...extraLegacyDirs.map((dir) => eventBridgePath(path.resolve(dir))).filter((file) => file !== bridgeFile)]
    : [];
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
      const payload = {
        schemaVersion: 1,
        pid,
        url,
        token,
        hooks: [...LIFECYCLE_HOOKS],
        startedAtMs: Date.now(),
      };
      const writeAt = (target) => {
        const tmp = target + '.' + pid + '.' + Date.now() + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(payload, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
        fs.renameSync(tmp, target);
      };
      writeAt(bridgeFile);
      for (const legacyFile of bridgeFiles.slice(1)) {
        try {
          ensureDir(path.dirname(legacyFile));
          writeAt(legacyFile);
        } catch (err) {
          log('legacy event bridge write failed: ' + String(err && err.message || err));
        }
      }
      return true;
    } catch (err) {
      log('event bridge write failed: ' + String(err && err.message || err));
      return false;
    }
  }

  function removeOwnBridgeDescriptor(pid = process.pid) {
    let removed = false;
    for (const target of bridgeFiles) {
      if (!fs.existsSync(target)) continue;
      try {
        const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
        if (parsed && parsed.pid === pid) {
          fs.unlinkSync(target);
          removed = true;
        }
      } catch { /* ignore */ }
    }
    return removed;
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
