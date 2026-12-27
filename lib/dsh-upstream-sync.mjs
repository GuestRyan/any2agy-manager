import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { pluginDataDir, resolveHomeDir } from './panel-registry.mjs';
import { ensureDir } from './fs-util.mjs';
import { parseSemver, resolvePluginsDir, MAX_BACKUPS_PER_PLUGIN } from './plugin-updater.mjs';

const execFileAsync = promisify(execFile);

export const DEFAULT_DSH_UPSTREAM_ROOT = 'C:\\Users\\ryan0\\.dsh\\profiles\\desktop\\node_modules';

export const DSH_UPSTREAM_MAP = Object.freeze({
  'dsh2agy-prime-memory': Object.freeze({
    pluginId: 'dsh2agy-prime-memory',
    upstreamPackage: 'dsh-prime-memory',
    bridgeMode: 'thin-ref',
    defaultTier: 1,
    defaultPolicy: 'safe-auto',
    allowedDeepseekDeps: Object.freeze([
      '@deepseek-ai/schemastery',
      '@deepseek-ai/dsh-llm',
      '@deepseek-ai/cordis',
      '@deepseek-ai/dsh-agent',
      '@deepseek-ai/dsh-client-connection',
      '@deepseek-ai/dsh-client-ui-primitives',
      '@deepseek-ai/dsh-home-paths',
      '@deepseek-ai/dsh-session',
      '@deepseek-ai/dsh-settings',
      '@deepseek-ai/dsh-system-prompt',
      '@deepseek-ai/dsh-tools',
    ]),
    keyFiles: Object.freeze(['package.json', 'dist/index.js']),
    vendorTargetRel: null,
    postSyncScript: null,
    localRepoDir: 'D:\\Code\\dsh2agy\\dsh2agy-prime-memory',
  }),
  'dsh2agy-workbuddy-connect': Object.freeze({
    pluginId: 'dsh2agy-workbuddy-connect',
    upstreamPackage: 'dsh-connect-workbuddy',
    bridgeMode: 'vendor-copy',
    defaultTier: 2,
    defaultPolicy: 'sandbox-build-rollback',
    allowedDeepseekDeps: Object.freeze([
      '@deepseek-ai/schemastery',
      '@deepseek-ai/dsh-llm',
      '@deepseek-ai/dsh-llm-pi-ai',
      '@deepseek-ai/cordis',
      '@deepseek-ai/dsh-atomic-write',
      '@deepseek-ai/dsh-attachment',
      '@deepseek-ai/dsh-client-ui-primitives',
      '@deepseek-ai/dsh-client-ui-renderer',
      '@deepseek-ai/dsh-client-ui-settings',
      '@deepseek-ai/dsh-home-paths',
      '@deepseek-ai/dsh-host-webserver',
      '@deepseek-ai/dsh-settings',
    ]),
    keyFiles: Object.freeze(['package.json', 'lib/index.js']),
    vendorTargetRel: 'vendor/dsh-connect-workbuddy',
    postSyncScript: null,
    localRepoDir: 'D:\\Code\\dsh2agy\\dsh2agy-workbuddy-connect',
  }),
  'dsh2agy-genui': Object.freeze({
    pluginId: 'dsh2agy-genui',
    upstreamPackage: '@changfenhuang/dsh-genui',
    bridgeMode: 'bundle-build',
    defaultTier: 2,
    defaultPolicy: 'sandbox-build-rollback',
    allowedDeepseekDeps: Object.freeze([
      '@deepseek-ai/schemastery',
      '@deepseek-ai/dsh-llm',
      '@deepseek-ai/cordis',
      '@deepseek-ai/dsh-agent',
      '@deepseek-ai/dsh-agent-loop',
      '@deepseek-ai/dsh-api-session-controller',
      '@deepseek-ai/dsh-client-ui-chat',
      '@deepseek-ai/dsh-client-ui-conversation',
      '@deepseek-ai/dsh-client-ui-input-trigger',
      '@deepseek-ai/dsh-client-ui-primitives',
      '@deepseek-ai/dsh-client-ui-renderer',
      '@deepseek-ai/dsh-client-ui-session',
      '@deepseek-ai/dsh-client-ui-settings',
      '@deepseek-ai/dsh-client-ui-slots',
      '@deepseek-ai/dsh-client-ui-tool',
      '@deepseek-ai/dsh-session',
      '@deepseek-ai/dsh-session-store',
      '@deepseek-ai/dsh-settings',
      '@deepseek-ai/dsh-skill',
      '@deepseek-ai/dsh-system-prompt',
      '@deepseek-ai/dsh-tools',
      '@deepseek-ai/dsh-util-values',
    ]),
    keyFiles: Object.freeze(['package.json', 'lib/index.js']),
    vendorTargetRel: null,
    postSyncScript: 'D:\\Code\\dsh2agy\\dsh2agy-genui\\scripts\\apply-tcb-s2.mjs',
    localRepoDir: 'D:\\Code\\dsh2agy\\dsh2agy-genui',
  }),
});

export const DSH_MANAGED_IDS = Object.freeze(Object.keys(DSH_UPSTREAM_MAP));

function writeJsonAtomic(filePath, data) {
  ensureDir(path.dirname(filePath));
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, filePath);
}

function safeReadJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

export function resolveDshUpstreamRoot(env = process.env) {
  if (env.DSH_UPSTREAM_ROOT) return path.resolve(env.DSH_UPSTREAM_ROOT);
  const home = resolveHomeDir(env);
  const candidate = path.join(home, '.dsh', 'profiles', 'desktop', 'node_modules');
  return fs.existsSync(candidate) ? candidate : DEFAULT_DSH_UPSTREAM_ROOT;
}

export function computeKeyFilesHash(baseDir, keyFiles) {
  const hash = createHash('sha256');
  const included = [];
  for (const rel of keyFiles) {
    const full = path.join(baseDir, rel);
    if (!fs.existsSync(full)) continue;
    hash.update(rel);
    hash.update('\0');
    hash.update(fs.readFileSync(full));
    hash.update('\0');
    included.push(rel);
  }
  return {
    hash: included.length ? hash.digest('hex').slice(0, 16) : null,
    included,
  };
}

export function findUnadaptedDeepseekDeps(pkgJson, allowedDeps = []) {
  const allowed = new Set(allowedDeps);
  const found = new Set();
  const sections = ['dependencies', 'peerDependencies', 'optionalDependencies'];
  for (const sec of sections) {
    const map = pkgJson && pkgJson[sec];
    if (!map || typeof map !== 'object') continue;
    for (const name of Object.keys(map)) {
      if (name.startsWith('@deepseek-ai/') && !allowed.has(name)) {
        found.add(name);
      }
    }
  }
  return [...found].sort();
}

export function classifyDshRisk({
  entry,
  syncedVersion,
  upstreamVersion,
  unadaptedDeps,
  dirtyRepo,
  hasChange,
}) {
  if (dirtyRepo) {
    return {
      tier: 3,
      policy: 'notify-only',
      reason: `本地仓库存在未提交改动（${entry.localRepoDir}），拒绝自动覆写`,
    };
  }
  if (unadaptedDeps && unadaptedDeps.length > 0) {
    return {
      tier: 3,
      policy: 'notify-only',
      reason: `检测到未适配的 @deepseek-ai/* 内部依赖：${unadaptedDeps.join(', ')}`,
    };
  }
  const sp = syncedVersion ? parseSemver(syncedVersion) : null;
  const up = upstreamVersion ? parseSemver(upstreamVersion) : null;
  if (sp && up && up.major > sp.major) {
    return {
      tier: 3,
      policy: 'notify-only',
      reason: `上游发生 Major 大版本跨越（${syncedVersion} → ${upstreamVersion}），需人工核验`,
    };
  }
  if (!hasChange) {
    return {
      tier: entry.defaultTier,
      policy: entry.defaultPolicy,
      reason: '已是最新同步状态',
    };
  }
  if (entry.bridgeMode === 'thin-ref') {
    return {
      tier: 1,
      policy: 'safe-auto',
      reason: 'thin-ref 桥接模式：patch/minor 更新通过依赖预检与 MCP 冒烟后可自动同步',
    };
  }
  return {
    tier: 2,
    policy: 'sandbox-build-rollback',
    reason: `${entry.bridgeMode} 模式：将在 staging 执行刷新/重注与 MCP 冒烟，失败自动回滚`,
  };
}

function copyDirSync(src, dst) {
  ensureDir(dst);
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    if (ent.name === '.git' || ent.name === '.mcp-trash' || ent.isSymbolicLink()) continue;
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDirSync(s, d);
    else if (ent.isFile()) fs.copyFileSync(s, d);
  }
}

function listBackupsFor(backupRoot, pluginId) {
  if (!fs.existsSync(backupRoot)) return [];
  const prefix = `${pluginId}-dsh-`;
  return fs.readdirSync(backupRoot, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith(prefix))
    .map((e) => {
      const full = path.join(backupRoot, e.name);
      let mtimeMs = 0;
      try { mtimeMs = fs.statSync(full).mtimeMs; } catch { /* ignore */ }
      return { id: e.name, path: full, mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
}

function pruneOldBackups(backupRoot, pluginId, keep = MAX_BACKUPS_PER_PLUGIN) {
  for (const old of listBackupsFor(backupRoot, pluginId).slice(keep)) {
    try { fs.rmSync(old.path, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

export async function runMcpSmokeTest(pluginDir, options = {}) {
  const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : 12000;
  const serverPath = path.join(pluginDir, 'dist', 'mcp-server.mjs');
  if (!fs.existsSync(serverPath)) {
    return { ok: false, error: 'missing_mcp_server', message: `缺少 ${serverPath}` };
  }
  return new Promise((resolve) => {
    let settled = false;
    let buf = '';
    let stderr = '';
    const finish = (res) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { child.kill(); } catch { /* ignore */ }
      resolve(res);
    };
    const child = spawn(process.execPath, [serverPath], {
      cwd: pluginDir,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    const timer = setTimeout(() => {
      finish({ ok: false, error: 'mcp_smoke_timeout', message: stderr.slice(0, 300) || 'MCP 冒烟超时' });
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();
    child.on('error', (err) => finish({ ok: false, error: 'mcp_spawn_error', message: String(err && err.message || err) }));
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.stdout.on('data', (d) => {
      buf += d.toString();
      const lines = buf.split('\n');
      buf = lines.pop() || '';
      for (const line of lines) {
        const t = line.trim();
        if (!t) continue;
        try {
          const msg = JSON.parse(t);
          if (msg.id === 1 && msg.result) {
            child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
            child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) + '\n');
          } else if (msg.id === 2) {
            const tools = Array.isArray(msg.result?.tools) ? msg.result.tools : [];
            if (tools.length > 0) finish({ ok: true, toolCount: tools.length });
            else finish({ ok: false, error: 'mcp_empty_tools', message: 'tools/list 返回空列表' });
          }
        } catch { /* ignore non-JSON stdout lines */ }
      }
    });
    child.stdin.write(JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'dsh-upstream-smoke', version: '1.0.0' } },
    }) + '\n');
  });
}

async function defaultCheckRepoDirty(repoDir, execFn) {
  if (!repoDir || !fs.existsSync(path.join(repoDir, '.git'))) return false;
  try {
    const res = await execFn('git', ['status', '--porcelain'], { cwd: repoDir, timeout: 8000, windowsHide: true });
    return String(res && res.stdout || '').trim().length > 0;
  } catch {
    return false;
  }
}

export function createDshUpstreamSync(options = {}) {
  const env = options.env || process.env;
  const dataDir = options.dataDir || pluginDataDir(env);
  const pluginsDir = options.pluginsDir || resolvePluginsDir(env);
  const upstreamRoot = options.upstreamRoot || resolveDshUpstreamRoot(env);
  const upstreamMap = options.upstreamMap || DSH_UPSTREAM_MAP;
  const backupRoot = options.backupRoot || path.join(dataDir, 'dsh-backups');
  const stagingRoot = options.stagingRoot || path.join(dataDir, 'dsh-staging');
  const statePath = path.join(dataDir, 'dsh-upstream-state.json');
  const execFn = options.execFn || execFileAsync;
  const smokeCheckFn = options.smokeCheckFn || runMcpSmokeTest;
  const checkRepoDirtyFn = options.checkRepoDirtyFn || ((dir) => defaultCheckRepoDirty(dir, execFn));
  const postSyncHook = options.postSyncHook || null;
  const log = options.log || (() => {});
  const onBeforeReplace = options.onBeforeReplace || (async () => {});
  const onAfterReplace = options.onAfterReplace || (async () => {});

  let cachedState = safeReadJson(statePath) || { checkedAt: 0, plugins: {} };
  let inFlight = null;

  function persistState() {
    try {
      ensureDir(dataDir);
      writeJsonAtomic(statePath, cachedState);
    } catch (err) {
      log('dsh upstream state persist failed: ' + String(err && err.message || err));
    }
  }

  function resolveUpstreamDir(entry) {
    return path.join(upstreamRoot, ...entry.upstreamPackage.split('/'));
  }

  async function inspectOne(entry) {
    const pluginDir = path.join(pluginsDir, entry.pluginId);
    const pj = safeReadJson(path.join(pluginDir, 'plugin.json')) || null;
    const upstreamDir = resolveUpstreamDir(entry);
    const upPkg = safeReadJson(path.join(upstreamDir, 'package.json')) || null;
    const prev = (cachedState.plugins && cachedState.plugins[entry.pluginId]) || {};
    const backups = listBackupsFor(backupRoot, entry.pluginId).map((b) => ({ id: b.id, mtimeMs: b.mtimeMs }));

    const agyVersion = pj ? String(pj.version || '0.0.0') : null;
    const installed = Boolean(pj);
    const upstreamFound = Boolean(upPkg);
    const dshCurrentVersion = upPkg ? String(upPkg.version || '0.0.0') : null;
    const hashInfo = upstreamFound ? computeKeyFilesHash(upstreamDir, entry.keyFiles) : { hash: null, included: [] };
    const dshCurrentHash = hashInfo.hash;
    const dshSyncedVersion = prev.dshUpstreamVersion || null;
    const dshSyncedHash = prev.dshUpstreamHash || null;

    const versionChanged = upstreamFound && (!dshSyncedVersion || dshSyncedVersion !== dshCurrentVersion);
    const hashChanged = upstreamFound && (!dshSyncedHash || (dshCurrentHash && dshSyncedHash !== dshCurrentHash));
    const hasChange = Boolean(upstreamFound && (versionChanged || hashChanged));

    const unadaptedDeps = upstreamFound ? findUnadaptedDeepseekDeps(upPkg, entry.allowedDeepseekDeps) : [];
    const dirtyRepo = await checkRepoDirtyFn(entry.localRepoDir);

    const risk = upstreamFound
      ? classifyDshRisk({
          entry,
          syncedVersion: dshSyncedVersion || agyVersion,
          upstreamVersion: dshCurrentVersion,
          unadaptedDeps,
          dirtyRepo,
          hasChange,
        })
      : { tier: 3, policy: 'notify-only', reason: `未找到上游包：${upstreamDir}` };

    return {
      id: entry.pluginId,
      installed,
      agyVersion,
      upstreamPackage: entry.upstreamPackage,
      upstreamFound,
      bridgeMode: entry.bridgeMode,
      dshUpstreamVersion: dshCurrentVersion,
      dshUpstreamHash: dshCurrentHash,
      dshSyncedVersion,
      dshSyncedHash,
      hasUpdate: hasChange,
      versionChanged,
      hashChanged,
      tier: risk.tier,
      policy: risk.policy,
      reason: risk.reason,
      unadaptedDeps,
      dirtyRepo,
      syncedAt: prev.syncedAt || null,
      checkedAt: Date.now(),
      status: !upstreamFound
        ? 'missing_upstream'
        : (risk.tier === 3 ? 'notify_only' : (hasChange ? 'update_available' : 'up_to_date')),
      backups,
      canRollback: backups.length > 0,
    };
  }

  function getStatus() {
    const items = Object.values(upstreamMap).map((entry) => {
      const prev = (cachedState.plugins && cachedState.plugins[entry.pluginId]) || {};
      const pj = safeReadJson(path.join(pluginsDir, entry.pluginId, 'plugin.json')) || null;
      const backups = listBackupsFor(backupRoot, entry.pluginId).map((b) => ({ id: b.id, mtimeMs: b.mtimeMs }));
      return {
        id: entry.pluginId,
        installed: Boolean(pj),
        agyVersion: pj ? String(pj.version || '0.0.0') : null,
        upstreamPackage: entry.upstreamPackage,
        bridgeMode: entry.bridgeMode,
        dshUpstreamVersion: prev.dshUpstreamVersion || null,
        dshUpstreamHash: prev.dshUpstreamHash || null,
        dshSyncedVersion: prev.dshSyncedVersion || prev.dshUpstreamVersion || null,
        dshSyncedHash: prev.dshSyncedHash || prev.dshUpstreamHash || null,
        tier: prev.tier || entry.defaultTier,
        policy: prev.policy || entry.defaultPolicy,
        reason: prev.reason || '尚未检查上游',
        hasUpdate: Boolean(prev.hasUpdate),
        status: prev.status || 'unchecked',
        checkedAt: prev.checkedAt || null,
        syncedAt: prev.syncedAt || null,
        backups,
        canRollback: backups.length > 0,
      };
    });
    return {
      ok: true,
      upstreamRoot,
      checkedAt: cachedState.checkedAt || null,
      inFlight: inFlight ? { ...inFlight } : null,
      updateCount: items.filter((i) => i.hasUpdate).length,
      plugins: items,
    };
  }

  async function checkDshUpstream(opts = {}) {
    const targetId = typeof opts.pluginId === 'string' && opts.pluginId.trim() ? opts.pluginId.trim() : null;
    if (targetId && !upstreamMap[targetId]) {
      return { ok: false, error: 'unsupported_plugin', message: `不在 DSH 上游同步清单内：${targetId}` };
    }
    const entries = targetId ? [upstreamMap[targetId]] : Object.values(upstreamMap);
    const items = [];
    for (const entry of entries) {
      items.push(await inspectOne(entry));
    }
    if (opts.persist !== false) {
      if (!cachedState.plugins || typeof cachedState.plugins !== 'object') cachedState.plugins = {};
      for (const item of items) {
        const prev = cachedState.plugins[item.id] || {};
        cachedState.plugins[item.id] = {
          ...prev,
          dshUpstreamVersion: item.dshUpstreamVersion,
          dshUpstreamHash: item.dshUpstreamHash,
          tier: item.tier,
          policy: item.policy,
          reason: item.reason,
          hasUpdate: item.hasUpdate,
          status: item.status,
          checkedAt: item.checkedAt,
        };
      }
      if (!targetId) cachedState.checkedAt = Date.now();
      persistState();
    }
    return {
      ok: true,
      upstreamRoot,
      checkedAt: Date.now(),
      updateCount: items.filter((i) => i.hasUpdate).length,
      plugins: items,
    };
  }

  async function syncDshUpstream(opts = {}) {
    const pluginId = typeof opts.pluginId === 'string' ? opts.pluginId.trim() : '';
    const entry = upstreamMap[pluginId];
    if (!entry) {
      return { ok: false, error: 'unsupported_plugin', message: `仅支持 3 个 DSH 迁移插件：${DSH_MANAGED_IDS.join(', ')}` };
    }
    if (inFlight) {
      return { ok: false, error: 'sync_in_progress', message: `正在同步 ${inFlight.pluginId}，请稍候` };
    }

    inFlight = { pluginId, phase: 'inspecting', startedAt: Date.now() };
    const pluginDir = path.join(pluginsDir, pluginId);
    const upstreamDir = resolveUpstreamDir(entry);
    const stamp = Date.now();
    const stagedDir = path.join(stagingRoot, `${pluginId}-${stamp}`);
    const backupDir = path.join(backupRoot, `${pluginId}-dsh-${stamp}`);

    try {
      const info = await inspectOne(entry);
      if (!info.installed) {
        return { ok: false, error: 'plugin_not_found', message: `未安装插件：${pluginId}` };
      }
      if (!info.upstreamFound) {
        return { ok: false, error: 'missing_upstream', message: `未找到上游目录：${upstreamDir}` };
      }
      if (info.tier === 3) {
        return {
          ok: false,
          pluginId,
          tier: 3,
          policy: 'notify-only',
          error: 'notify_only',
          message: info.reason,
          unadaptedDeps: info.unadaptedDeps,
          dirtyRepo: info.dirtyRepo,
        };
      }

      // Prepare staging copy (for both Tier 1 & Tier 2 validation)
      inFlight.phase = 'staging';
      ensureDir(stagingRoot);
      copyDirSync(pluginDir, stagedDir);

      // Sync unmodified skills/rules if present in upstream
      for (const folder of ['skills', 'rules']) {
        const upFolder = path.join(upstreamDir, folder);
        if (fs.existsSync(upFolder) && fs.statSync(upFolder).isDirectory()) {
          copyDirSync(upFolder, path.join(stagedDir, folder));
        }
      }

      // Tier 2: vendor copy or post-sync build hook (e.g., apply-tcb-s2.mjs)
      if (info.tier === 2) {
        if (entry.vendorTargetRel) {
          inFlight.phase = 'vendoring';
          const vendorDst = path.join(stagedDir, ...entry.vendorTargetRel.split('/'));
          copyDirSync(upstreamDir, vendorDst);
        }
        if (postSyncHook) {
          inFlight.phase = 'post_sync_hook';
          await postSyncHook({ entry, stagedDir, upstreamDir, pluginDir });
        } else if (entry.postSyncScript && fs.existsSync(entry.postSyncScript)) {
          inFlight.phase = 'building';
          await execFn(process.execPath, [entry.postSyncScript], {
            cwd: path.dirname(path.dirname(entry.postSyncScript)),
            timeout: 60000,
            windowsHide: true,
          });
        }
      }

      // MCP stdio smoke check on staged plugin
      inFlight.phase = 'smoke_check';
      const smoke = await smokeCheckFn(stagedDir);
      if (!smoke || !smoke.ok) {
        try { fs.rmSync(stagedDir, { recursive: true, force: true }); } catch { /* ignore */ }
        return {
          ok: false,
          pluginId,
          tier: info.tier,
          policy: info.policy,
          error: 'smoke_check_failed',
          message: `staging MCP 冒烟失败，已中止且未改动原插件：${smoke?.message || smoke?.error || 'unknown'}`,
          rolledBack: false,
        };
      }

      // Backup current plugin dir & replace atomically
      inFlight.phase = 'replacing';
      await onBeforeReplace(pluginId);
      ensureDir(backupRoot);
      copyDirSync(pluginDir, backupDir);
      try {
        const hadNodeModules = fs.existsSync(path.join(pluginDir, 'node_modules'));
        const stagedHasNodeModules = fs.existsSync(path.join(stagedDir, 'node_modules'));
        for (const ent of fs.readdirSync(pluginDir, { withFileTypes: true })) {
          if (ent.name === 'node_modules' && hadNodeModules && !stagedHasNodeModules) continue;
          fs.rmSync(path.join(pluginDir, ent.name), { recursive: true, force: true });
        }
        copyDirSync(stagedDir, pluginDir);
      } catch (replaceErr) {
        try { copyDirSync(backupDir, pluginDir); } catch { /* ignore */ }
        throw replaceErr;
      }

      pruneOldBackups(backupRoot, pluginId, MAX_BACKUPS_PER_PLUGIN);
      try { fs.rmSync(stagedDir, { recursive: true, force: true }); } catch { /* ignore */ }

      if (!cachedState.plugins || typeof cachedState.plugins !== 'object') cachedState.plugins = {};
      cachedState.plugins[pluginId] = {
        dshUpstreamVersion: info.dshUpstreamVersion,
        dshUpstreamHash: info.dshUpstreamHash,
        dshSyncedVersion: info.dshUpstreamVersion,
        dshSyncedHash: info.dshUpstreamHash,
        tier: info.tier,
        policy: info.policy,
        reason: '同步成功',
        hasUpdate: false,
        status: 'up_to_date',
        checkedAt: Date.now(),
        syncedAt: Date.now(),
      };
      persistState();
      await onAfterReplace(pluginId);

      return {
        ok: true,
        pluginId,
        tier: info.tier,
        policy: info.policy,
        bridgeMode: entry.bridgeMode,
        dshUpstreamVersion: info.dshUpstreamVersion,
        dshUpstreamHash: info.dshUpstreamHash,
        backupId: path.basename(backupDir),
        toolCount: smoke.toolCount || null,
        message: `已完成 ${pluginId} 上游同步（v${info.dshUpstreamVersion}，${info.policy}）`,
      };
    } catch (err) {
      try { fs.rmSync(stagedDir, { recursive: true, force: true }); } catch { /* ignore */ }
      log(`dsh upstream sync ${pluginId} failed: ` + String(err && err.message || err));
      return { ok: false, pluginId, error: 'sync_failed', message: String(err && err.message || err) };
    } finally {
      inFlight = null;
    }
  }

  async function rollbackDshUpstream(opts = {}) {
    const pluginId = typeof opts.pluginId === 'string' ? opts.pluginId.trim() : '';
    if (!upstreamMap[pluginId]) {
      return { ok: false, error: 'unsupported_plugin', message: `不在 DSH 上游同步清单内：${pluginId}` };
    }
    if (inFlight) {
      return { ok: false, error: 'sync_in_progress', message: `正在同步 ${inFlight.pluginId}，请稍候` };
    }
    const pluginDir = path.join(pluginsDir, pluginId);
    if (!fs.existsSync(pluginDir)) {
      return { ok: false, error: 'plugin_not_found', message: `未找到插件：${pluginId}` };
    }
    const backups = listBackupsFor(backupRoot, pluginId);
    const chosen = opts.backupId ? backups.find((b) => b.id === opts.backupId) : backups[0];
    if (!chosen) {
      return { ok: false, error: 'backup_not_found', message: `未找到 ${pluginId} 的 DSH 同步备份` };
    }

    inFlight = { pluginId, phase: 'rolling_back', startedAt: Date.now() };
    try {
      await onBeforeReplace(pluginId);
      for (const ent of fs.readdirSync(pluginDir, { withFileTypes: true })) {
        if (ent.name === 'node_modules' && !fs.existsSync(path.join(chosen.path, 'node_modules'))) continue;
        fs.rmSync(path.join(pluginDir, ent.name), { recursive: true, force: true });
      }
      copyDirSync(chosen.path, pluginDir);
      await onAfterReplace(pluginId);
      return {
        ok: true,
        pluginId,
        backupId: chosen.id,
        message: `已回滚 ${pluginId} 的 DSH 同步备份（${chosen.id}）`,
      };
    } catch (err) {
      return { ok: false, pluginId, error: 'rollback_failed', message: String(err && err.message || err) };
    } finally {
      inFlight = null;
    }
  }

  return {
    getStatus,
    checkDshUpstream,
    syncDshUpstream,
    rollbackDshUpstream,
  };
}
