import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { PLUGIN_ID, LEGACY_PLUGIN_ID, SELF_PLUGIN_IDS, resolveHomeDir, pluginDataDir } from './panel-registry.mjs';
import { ensureDir } from './fs-util.mjs';
import { discoverSidecarLeaderPids, scrubElectronEnv } from './reload-controller.mjs';

function writeJsonAtomic(filePath, data) {
  ensureDir(path.dirname(filePath));
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, filePath);
}

const execFileAsync = promisify(execFile);

export const DEFAULT_GITHUB_SOURCES = Object.freeze({
  [PLUGIN_ID]: {
    provider: 'github',
    repo: 'GuestRyan/dsh2agy-native-panels',
    branch: 'main',
  },
  'dsh2agy-native-panels': {
    provider: 'github',
    repo: 'GuestRyan/dsh2agy-native-panels',
    branch: 'main',
  },
  'dsh2agy-xiaojiang': {
    provider: 'github',
    repo: 'GuestRyan/dsh2agy-xiaojiang',
    branch: 'main',
  },
});

export const DEFAULT_CHECK_TTL_MS = 15 * 60 * 1000;
export const MAX_BACKUPS_PER_PLUGIN = 3;
const MANAGED_PLUGIN_ID_RE = /^[a-z0-9]+2agy-[a-z0-9-]+$/i;
const GITHUB_REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

export function isManagedPluginId(pluginId) {
  return typeof pluginId === 'string' && MANAGED_PLUGIN_ID_RE.test(pluginId);
}

export function parseSemver(raw) {
  if (typeof raw !== 'string') return null;
  const match = SEMVER_RE.exec(raw.trim());
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] || '',
    normalized: `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}${match[4] ? '-' + match[4] : ''}`,
  };
}

export function compareSemver(a, b) {
  const pa = parseSemver(String(a || ''));
  const pb = parseSemver(String(b || ''));
  if (!pa && !pb) return 0;
  if (!pa) return -1;
  if (!pb) return 1;
  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;
  if (pa.prerelease === pb.prerelease) return 0;
  if (!pa.prerelease) return 1;
  if (!pb.prerelease) return -1;
  return pa.prerelease > pb.prerelease ? 1 : -1;
}

export function parseGithubRepo(raw) {
  if (!raw) return null;
  const value = typeof raw === 'string' ? raw : (typeof raw.url === 'string' ? raw.url : '');
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (GITHUB_REPO_RE.test(trimmed)) return trimmed;
  const match = /^https?:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?(?:\/.*)?$/i.exec(trimmed);
  return match ? match[1] : null;
}

function safeReadJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

export function resolvePluginsDir(env = process.env) {
  if (env.AGY_PLUGINS_DIR) return path.resolve(env.AGY_PLUGINS_DIR);
  return path.join(resolveHomeDir(env), '.gemini', 'config', 'plugins');
}

function loadSourcesOverride(dataDir) {
  const file = path.join(dataDir, 'updater-sources.json');
  const raw = safeReadJson(file);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return raw;
}

export function discoverManagedPlugins(options = {}) {
  const env = options.env || process.env;
  const dataDir = options.dataDir || pluginDataDir(env);
  const pluginsDir = options.pluginsDir || resolvePluginsDir(env);
  const overrides = { ...DEFAULT_GITHUB_SOURCES, ...loadSourcesOverride(dataDir), ...(options.sourcesOverride || {}) };
  if (!fs.existsSync(pluginsDir)) return [];
  const entries = fs.readdirSync(pluginsDir, { withFileTypes: true });
  const list = [];
  for (const ent of entries) {
    if (!ent.isDirectory() || !isManagedPluginId(ent.name)) continue;
    const dir = path.join(pluginsDir, ent.name);
    const pj = safeReadJson(path.join(dir, 'plugin.json')) || {};
    const pkg = safeReadJson(path.join(dir, 'package.json')) || {};
    const currentVersion = String(pj.version || pkg.version || '0.0.0').trim();
    const isSelf = SELF_PLUGIN_IDS.includes(ent.name);
    const override = overrides[ent.name] || (isSelf ? (overrides[PLUGIN_ID] || overrides[LEGACY_PLUGIN_ID] || null) : null);
    const inferredRepo = parseGithubRepo(pj.repository) || parseGithubRepo(pkg.repository);
    let source = null;
    if (override && override.provider === 'github' && parseGithubRepo(override.repo)) {
      source = {
        provider: 'github',
        repo: parseGithubRepo(override.repo),
        branch: override.branch || 'main',
      };
    } else if (inferredRepo) {
      source = {
        provider: 'github',
        repo: inferredRepo,
        branch: 'main',
      };
    }
    list.push({
      id: ent.name,
      title: String(pj.displayName || pj.name || pj.title || ent.name),
      dir,
      currentVersion,
      isSelf,
      source,
    });
  }
  list.sort((a, b) => {
    if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
    if (Boolean(a.source) !== Boolean(b.source)) return a.source ? -1 : 1;
    return a.id.localeCompare(b.id);
  });
  return list;
}

async function resolveGithubToken(env, execFn) {
  const fromEnv = (env.GITHUB_TOKEN || env.GH_TOKEN || '').trim();
  if (fromEnv) return fromEnv;
  try {
    const res = await execFn('gh', ['auth', 'token'], { timeout: 3000, windowsHide: true });
    const tok = String(res && res.stdout || '').trim();
    return tok || '';
  } catch {
    return '';
  }
}

async function fetchGithubJson(url, { fetchFn, token }) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'any2agy-manager-updater',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchFn(url, { headers });
  const status = res.status;
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { ok: res.ok, status, data };
}

export async function checkGithubLatest(repo, options = {}) {
  const fetchFn = options.fetchFn || globalThis.fetch;
  const token = options.token || '';
  const relUrl = `https://api.github.com/repos/${repo}/releases/latest`;
  const rel = await fetchGithubJson(relUrl, { fetchFn, token });
  if (rel.ok && rel.data && rel.data.tag_name) {
    const tag = String(rel.data.tag_name);
    const ver = parseSemver(tag)?.normalized || tag.replace(/^v/i, '');
    const assets = Array.isArray(rel.data.assets) ? rel.data.assets : [];
    const zipAsset = assets.find((a) => typeof a?.name === 'string' && /\.zip$/i.test(a.name) && typeof a.browser_download_url === 'string');
    return {
      ok: true,
      kind: 'release',
      tag,
      version: ver,
      publishedAt: rel.data.published_at || null,
      htmlUrl: rel.data.html_url || `https://github.com/${repo}/releases/tag/${encodeURIComponent(tag)}`,
      downloadUrl: zipAsset ? zipAsset.browser_download_url : (rel.data.zipball_url || `https://api.github.com/repos/${repo}/zipball/${encodeURIComponent(tag)}`),
      notes: typeof rel.data.body === 'string' ? rel.data.body.slice(0, 400) : '',
    };
  }
  if (rel.status !== 404) {
    return { ok: false, error: `github_http_${rel.status}`, message: String(rel.data?.message || `GitHub API returned ${rel.status}`) };
  }
  const tagsUrl = `https://api.github.com/repos/${repo}/tags?per_page=10`;
  const tags = await fetchGithubJson(tagsUrl, { fetchFn, token });
  if (!tags.ok || !Array.isArray(tags.data)) {
    return { ok: false, error: `github_tags_http_${tags.status}`, message: String(tags.data?.message || `GitHub tags API returned ${tags.status}`) };
  }
  const semverTags = tags.data
    .map((t) => ({ name: String(t?.name || ''), zipballUrl: t?.zipball_url || '' }))
    .filter((t) => parseSemver(t.name));
  semverTags.sort((a, b) => compareSemver(b.name, a.name));
  if (!semverTags.length) {
    return { ok: false, error: 'no_release_or_tag', message: '仓库暂无 Release 或语义化 Tag' };
  }
  const best = semverTags[0];
  return {
    ok: true,
    kind: 'tag',
    tag: best.name,
    version: parseSemver(best.name).normalized,
    publishedAt: null,
    htmlUrl: `https://github.com/${repo}/releases/tag/${encodeURIComponent(best.name)}`,
    downloadUrl: best.zipballUrl || `https://api.github.com/repos/${repo}/zipball/${encodeURIComponent(best.name)}`,
    notes: '',
  };
}

function copyDirSync(src, dst) {
  ensureDir(dst);
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    if (ent.name === '.git' || ent.name === '.mcp-trash') continue;
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isSymbolicLink()) continue;
    if (ent.isDirectory()) {
      copyDirSync(s, d);
    } else if (ent.isFile()) {
      fs.copyFileSync(s, d);
    }
  }
}

function listBackupsFor(backupRoot, pluginId) {
  if (!fs.existsSync(backupRoot)) return [];
  const prefix = `${pluginId}-`;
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
  const list = listBackupsFor(backupRoot, pluginId);
  for (const old of list.slice(keep)) {
    try { fs.rmSync(old.path, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

export function buildSelfUpdateHelperScript({
  waitPid,
  stagingDir,
  targetDir,
  backupDir,
  receiptPath,
  pluginId,
  fromVersion,
  toVersion,
}) {
  return [
    "'use strict';",
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    `const WAIT_PID = ${Number(waitPid) || 0};`,
    `const STAGING_DIR = ${JSON.stringify(stagingDir)};`,
    `const TARGET_DIR = ${JSON.stringify(targetDir)};`,
    `const BACKUP_DIR = ${JSON.stringify(backupDir)};`,
    `const RECEIPT_PATH = ${JSON.stringify(receiptPath)};`,
    `const PLUGIN_ID = ${JSON.stringify(pluginId)};`,
    `const FROM_VERSION = ${JSON.stringify(fromVersion)};`,
    `const TO_VERSION = ${JSON.stringify(toVersion)};`,
    "function isAlive(pid) { if (!pid) return false; try { process.kill(pid, 0); return true; } catch { return false; } }",
    "function copyDir(src, dst) {",
    "  fs.mkdirSync(dst, { recursive: true });",
    "  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {",
    "    if (ent.name === '.git' || ent.name === '.mcp-trash' || ent.isSymbolicLink()) continue;",
    "    const s = path.join(src, ent.name);",
    "    const d = path.join(dst, ent.name);",
    "    if (ent.isDirectory()) copyDir(s, d);",
    "    else if (ent.isFile()) fs.copyFileSync(s, d);",
    "  }",
    "}",
    "function writeReceipt(obj) {",
    "  try {",
    "    fs.mkdirSync(path.dirname(RECEIPT_PATH), { recursive: true });",
    "    fs.writeFileSync(RECEIPT_PATH, JSON.stringify({ ...obj, pluginId: PLUGIN_ID, fromVersion: FROM_VERSION, toVersion: TO_VERSION, at: new Date().toISOString() }, null, 2), 'utf8');",
    "  } catch {}",
    "}",
    "async function main() {",
    "  const deadline = Date.now() + 15000;",
    "  while (isAlive(WAIT_PID) && Date.now() < deadline) { await new Promise((r) => setTimeout(r, 200)); }",
    "  try {",
    "    if (fs.existsSync(TARGET_DIR)) copyDir(TARGET_DIR, BACKUP_DIR);",
    "    const hadNodeModules = fs.existsSync(path.join(TARGET_DIR, 'node_modules'));",
    "    const stagingHasNodeModules = fs.existsSync(path.join(STAGING_DIR, 'node_modules'));",
    "    for (const ent of fs.readdirSync(TARGET_DIR, { withFileTypes: true })) {",
    "      if (ent.name === 'node_modules' && hadNodeModules && !stagingHasNodeModules) continue;",
    "      fs.rmSync(path.join(TARGET_DIR, ent.name), { recursive: true, force: true });",
    "    }",
    "    copyDir(STAGING_DIR, TARGET_DIR);",
    "    writeReceipt({ ok: true, backupDir: BACKUP_DIR });",
    "  } catch (err) {",
    "    try {",
    "      if (fs.existsSync(BACKUP_DIR)) copyDir(BACKUP_DIR, TARGET_DIR);",
    "    } catch {}",
    "    writeReceipt({ ok: false, error: String(err && err.message || err) });",
    "  }",
    "}",
    "main();",
    "",
  ].join('\n');
}

async function defaultExtractZip(zipPath, destDir, execFn, platform = process.platform) {
  ensureDir(destDir);
  if (platform === 'win32') {
    await execFn('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-Command',
      `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`,
    ], { timeout: 60000, windowsHide: true });
    return;
  }
  await execFn('unzip', ['-q', '-o', zipPath, '-d', destDir], { timeout: 60000 });
}

function resolveExtractedRoot(extractDir) {
  const entries = fs.readdirSync(extractDir, { withFileTypes: true }).filter((e) => !e.name.startsWith('__MACOSX'));
  if (entries.length === 1 && entries[0].isDirectory()) {
    return path.join(extractDir, entries[0].name);
  }
  return extractDir;
}

function assertSafeTree(rootDir) {
  const resolvedRoot = path.resolve(rootDir);
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.resolve(dir, ent.name);
      if (!full.startsWith(resolvedRoot + path.sep) && full !== resolvedRoot) {
        throw new Error('unsafe_archive_path');
      }
      if (ent.isSymbolicLink()) {
        throw new Error('symlink_not_allowed_in_package');
      }
      if (ent.isDirectory()) walk(full);
    }
  };
  walk(resolvedRoot);
}

async function smokeCheckStagedPlugin(stagedDir, execFn) {
  const pj = safeReadJson(path.join(stagedDir, 'plugin.json'));
  if (!pj || typeof pj !== 'object' || !pj.version) {
    throw new Error('invalid_plugin_manifest');
  }
  const candidates = [
    path.join(stagedDir, 'dist', 'mcp-server.mjs'),
    path.join(stagedDir, 'sidecars', 'native-panels', 'main.mjs'),
    path.join(stagedDir, 'sidecars', 'xiaojiang', 'main.mjs'),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) {
      await execFn(process.execPath, ['--check', file], { timeout: 10000, windowsHide: true });
    }
  }
  return pj;
}

export function createPluginUpdater(options = {}) {
  const env = options.env || process.env;
  const dataDir = options.dataDir || pluginDataDir(env);
  const pluginsDir = options.pluginsDir || resolvePluginsDir(env);
  const backupRoot = options.backupRoot || path.join(dataDir, 'backups');
  const stagingRoot = options.stagingRoot || path.join(dataDir, 'staging');
  const statePath = path.join(dataDir, 'updater-state.json');
  const receiptPath = path.join(dataDir, 'last-update.json');
  const fetchFn = options.fetchFn || globalThis.fetch;
  const execFn = options.execFn || execFileAsync;
  const extractZipFn = options.extractZipFn || defaultExtractZip;
  const checkTtlMs = Number.isFinite(options.checkTtlMs) ? options.checkTtlMs : DEFAULT_CHECK_TTL_MS;
  const log = options.log || (() => {});
  const onBeforeReplace = options.onBeforeReplace || (async () => {});
  const onAfterReplace = options.onAfterReplace || (async () => {});
  const onSelfExit = options.onSelfExit || (() => {});
  const onProgress = options.onProgress || (() => {});
  const sourcesOverride = options.sourcesOverride || {};

  let inFlight = null;
  let cachedState = safeReadJson(statePath) || { checkedAt: 0, plugins: {} };

  function persistState() {
    try {
      ensureDir(dataDir);
      writeJsonAtomic(statePath, cachedState);
    } catch (err) {
      log('updater state persist failed: ' + String(err && err.message || err));
    }
  }

  function buildItemView(plugin) {
    const prev = (cachedState.plugins && cachedState.plugins[plugin.id]) || {};
    const backups = listBackupsFor(backupRoot, plugin.id).map((b) => ({ id: b.id, mtimeMs: b.mtimeMs }));
    let status = 'no_source';
    if (plugin.source) {
      if (inFlight && inFlight.pluginId === plugin.id) {
        status = 'updating';
      } else if (prev.error) {
        status = 'error';
      } else if (prev.latestVersion) {
        status = compareSemver(prev.latestVersion, plugin.currentVersion) > 0 ? 'update_available' : 'up_to_date';
      } else {
        status = 'unchecked';
      }
    }
    return {
      id: plugin.id,
      title: plugin.title,
      isSelf: plugin.isSelf,
      currentVersion: plugin.currentVersion,
      source: plugin.source,
      latestVersion: prev.latestVersion || null,
      latestTag: prev.latestTag || null,
      releaseKind: prev.releaseKind || null,
      htmlUrl: prev.htmlUrl || (plugin.source ? `https://github.com/${plugin.source.repo}` : null),
      publishedAt: prev.publishedAt || null,
      checkedAt: prev.checkedAt || null,
      error: prev.error || null,
      status,
      hasUpdate: status === 'update_available',
      backups,
      canRollback: backups.length > 0,
    };
  }

  function getStatus() {
    const plugins = discoverManagedPlugins({ env, dataDir, pluginsDir, sourcesOverride });
    const items = plugins.map(buildItemView);
    const lastReceipt = safeReadJson(receiptPath);
    return {
      ok: true,
      scope: 'dsh2agy-github-pilot',
      checkedAt: cachedState.checkedAt || null,
      inFlight: inFlight ? { ...inFlight } : null,
      updateCount: items.filter((i) => i.hasUpdate).length,
      lastReceipt,
      plugins: items,
    };
  }

  async function checkUpdates(opts = {}) {
    const force = Boolean(opts.force);
    const targetId = typeof opts.pluginId === 'string' && opts.pluginId.trim() ? opts.pluginId.trim() : null;
    if (targetId && !isManagedPluginId(targetId)) {
      return { ok: false, error: 'invalid_plugin_id', message: '仅支持 *2agy-* 系列插件' };
    }
    const now = Date.now();
    if (!force && !targetId && cachedState.checkedAt && (now - cachedState.checkedAt) < checkTtlMs) {
      return { ...getStatus(), fromCache: true };
    }
    const plugins = discoverManagedPlugins({ env, dataDir, pluginsDir, sourcesOverride });
    const targets = targetId ? plugins.filter((p) => p.id === targetId) : plugins;
    if (targetId && !targets.length) {
      return { ok: false, error: 'plugin_not_found', message: `未找到已安装插件：${targetId}` };
    }
    const token = await resolveGithubToken(env, execFn);
    if (!cachedState.plugins || typeof cachedState.plugins !== 'object') cachedState.plugins = {};
    for (const plugin of targets) {
      if (!plugin.source || plugin.source.provider !== 'github') continue;
      try {
        const res = await checkGithubLatest(plugin.source.repo, { fetchFn, token });
        if (res.ok) {
          cachedState.plugins[plugin.id] = {
            latestVersion: res.version,
            latestTag: res.tag,
            releaseKind: res.kind,
            downloadUrl: res.downloadUrl,
            htmlUrl: res.htmlUrl,
            publishedAt: res.publishedAt,
            checkedAt: Date.now(),
            error: null,
          };
        } else {
          cachedState.plugins[plugin.id] = {
            ...(cachedState.plugins[plugin.id] || {}),
            checkedAt: Date.now(),
            error: res.message || res.error || 'check_failed',
          };
        }
      } catch (err) {
        cachedState.plugins[plugin.id] = {
          ...(cachedState.plugins[plugin.id] || {}),
          checkedAt: Date.now(),
          error: String(err && err.message || err),
        };
      }
    }
    if (!targetId) cachedState.checkedAt = Date.now();
    persistState();
    return { ...getStatus(), fromCache: false };
  }

  async function downloadArchive(url, destZip, token) {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || !['api.github.com', 'github.com', 'codeload.github.com', 'objects.githubusercontent.com'].includes(parsed.hostname.toLowerCase())) {
      throw new Error('disallowed_download_host');
    }
    const headers = { 'User-Agent': 'any2agy-manager-updater' };
    if (token && (parsed.hostname === 'api.github.com' || parsed.hostname === 'github.com')) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetchFn(url, { headers, redirect: 'follow' });
    if (!res.ok) throw new Error(`download_http_${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length) throw new Error('empty_download');
    ensureDir(path.dirname(destZip));
    fs.writeFileSync(destZip, buf);
    return buf.length;
  }

  async function applyUpdate(opts = {}) {
    const pluginId = typeof opts.pluginId === 'string' ? opts.pluginId.trim() : '';
    if (!isManagedPluginId(pluginId)) {
      return { ok: false, error: 'invalid_plugin_id', message: '仅支持 *2agy-* 系列插件' };
    }
    if (inFlight) {
      return { ok: false, error: 'update_in_progress', message: `正在更新 ${inFlight.pluginId}，请稍候` };
    }
    const plugins = discoverManagedPlugins({ env, dataDir, pluginsDir, sourcesOverride });
    const plugin = plugins.find((p) => p.id === pluginId);
    if (!plugin) return { ok: false, error: 'plugin_not_found', message: `未找到插件：${pluginId}` };
    if (!plugin.source || plugin.source.provider !== 'github') {
      return { ok: false, error: 'no_update_source', message: `${pluginId} 尚未配置 GitHub 更新源` };
    }

    inFlight = { pluginId, phase: 'checking', startedAt: Date.now() };
    const emit = (phase, detail) => {
      if (inFlight) inFlight.phase = phase;
      try { onProgress({ pluginId, phase, detail, at: Date.now() }); } catch { /* ignore */ }
    };

    try {
      const token = await resolveGithubToken(env, execFn);
      let cached = cachedState.plugins && cachedState.plugins[pluginId];
      if (!cached || !cached.downloadUrl || opts.forceCheck) {
        const res = await checkGithubLatest(plugin.source.repo, { fetchFn, token });
        if (!res.ok) return { ok: false, error: res.error || 'check_failed', message: res.message || '检查更新失败' };
        cached = {
          latestVersion: res.version,
          latestTag: res.tag,
          releaseKind: res.kind,
          downloadUrl: res.downloadUrl,
          htmlUrl: res.htmlUrl,
          publishedAt: res.publishedAt,
          checkedAt: Date.now(),
          error: null,
        };
        if (!cachedState.plugins) cachedState.plugins = {};
        cachedState.plugins[pluginId] = cached;
        persistState();
      }
      const targetTag = typeof opts.targetTag === 'string' && opts.targetTag.trim() ? opts.targetTag.trim() : cached.latestTag;
      const downloadUrl = (targetTag && targetTag !== cached.latestTag)
        ? `https://api.github.com/repos/${plugin.source.repo}/zipball/${encodeURIComponent(targetTag)}`
        : cached.downloadUrl;

      emit('downloading', targetTag);
      const stamp = Date.now();
      const zipPath = path.join(stagingRoot, `${pluginId}-${stamp}.zip`);
      const extractDir = path.join(stagingRoot, `${pluginId}-${stamp}-extract`);
      await downloadArchive(downloadUrl, zipPath, token);

      emit('verifying', targetTag);
      await extractZipFn(zipPath, extractDir, execFn, process.platform);
      const stagedRoot = resolveExtractedRoot(extractDir);
      assertSafeTree(stagedRoot);
      const stagedManifest = await smokeCheckStagedPlugin(stagedRoot, execFn);
      const toVersion = String(stagedManifest.version || cached.latestVersion || targetTag);

      const backupId = `${pluginId}-${plugin.currentVersion}-${stamp}`;
      const backupDir = path.join(backupRoot, backupId);

      if (plugin.isSelf) {
        emit('scheduling_self_update', toVersion);
        const helperPath = path.join(dataDir, 'update-helper.cjs');
        const script = buildSelfUpdateHelperScript({
          waitPid: process.pid,
          stagingDir: stagedRoot,
          targetDir: plugin.dir,
          backupDir,
          receiptPath,
          pluginId,
          fromVersion: plugin.currentVersion,
          toVersion,
        });
        ensureDir(dataDir);
        fs.writeFileSync(helperPath, script, 'utf8');
        if (!options.dryRunSelfUpdate) {
          const child = spawn(process.execPath, [helperPath], {
            detached: true,
            stdio: 'ignore',
            windowsHide: true,
            env: scrubElectronEnv(env),
          });
          child.unref();
          setTimeout(() => {
            try { onSelfExit('self-update'); } catch { /* ignore */ }
          }, 300);
        }
        return {
          ok: true,
          pluginId,
          selfUpdate: true,
          fromVersion: plugin.currentVersion,
          toVersion,
          backupId,
          message: `已准备好自更新 ${pluginId} (${plugin.currentVersion} → ${toVersion})，宿主即将重启应用新版`,
        };
      }

      emit('stopping', pluginId);
      await onBeforeReplace(pluginId);
      try {
        const leaders = discoverSidecarLeaderPids({ env, selfPid: process.pid });
        for (const item of leaders) {
          if (item.pluginId === pluginId) {
            try { process.kill(item.pid, 'SIGTERM'); } catch { /* ignore */ }
          }
        }
      } catch { /* ignore */ }

      emit('replacing', toVersion);
      ensureDir(backupRoot);
      copyDirSync(plugin.dir, backupDir);
      try {
        const hadNodeModules = fs.existsSync(path.join(plugin.dir, 'node_modules'));
        const stagedHasNodeModules = fs.existsSync(path.join(stagedRoot, 'node_modules'));
        for (const ent of fs.readdirSync(plugin.dir, { withFileTypes: true })) {
          if (ent.name === 'node_modules' && hadNodeModules && !stagedHasNodeModules) continue;
          fs.rmSync(path.join(plugin.dir, ent.name), { recursive: true, force: true });
        }
        copyDirSync(stagedRoot, plugin.dir);
      } catch (replaceErr) {
        try { copyDirSync(backupDir, plugin.dir); } catch { /* ignore */ }
        throw replaceErr;
      }

      pruneOldBackups(backupRoot, pluginId, MAX_BACKUPS_PER_PLUGIN);
      try { fs.rmSync(zipPath, { force: true }); } catch { /* ignore */ }
      try { fs.rmSync(extractDir, { recursive: true, force: true }); } catch { /* ignore */ }

      writeJsonAtomic(receiptPath, {
        ok: true,
        pluginId,
        fromVersion: plugin.currentVersion,
        toVersion,
        backupId,
        at: new Date().toISOString(),
      });

      emit('reloading', toVersion);
      await onAfterReplace(pluginId);
      return {
        ok: true,
        pluginId,
        selfUpdate: false,
        fromVersion: plugin.currentVersion,
        toVersion,
        backupId,
        message: `已更新 ${pluginId}：v${plugin.currentVersion} → v${toVersion}`,
      };
    } catch (err) {
      log(`update ${pluginId} failed: ` + String(err && err.message || err));
      return { ok: false, error: 'update_failed', message: String(err && err.message || err) };
    } finally {
      inFlight = null;
    }
  }

  async function rollbackPlugin(opts = {}) {
    const pluginId = typeof opts.pluginId === 'string' ? opts.pluginId.trim() : '';
    if (!isManagedPluginId(pluginId)) {
      return { ok: false, error: 'invalid_plugin_id', message: '仅支持 *2agy-* 系列插件' };
    }
    if (inFlight) {
      return { ok: false, error: 'update_in_progress', message: `正在更新 ${inFlight.pluginId}，请稍候` };
    }
    const plugins = discoverManagedPlugins({ env, dataDir, pluginsDir, sourcesOverride });
    const plugin = plugins.find((p) => p.id === pluginId);
    if (!plugin) return { ok: false, error: 'plugin_not_found', message: `未找到插件：${pluginId}` };
    const backups = listBackupsFor(backupRoot, pluginId);
    const chosen = opts.backupId ? backups.find((b) => b.id === opts.backupId) : backups[0];
    if (!chosen) return { ok: false, error: 'backup_not_found', message: `未找到 ${pluginId} 的可用备份` };

    inFlight = { pluginId, phase: 'rolling_back', startedAt: Date.now() };
    try {
      await onBeforeReplace(pluginId);
      for (const ent of fs.readdirSync(plugin.dir, { withFileTypes: true })) {
        if (ent.name === 'node_modules' && !fs.existsSync(path.join(chosen.path, 'node_modules'))) continue;
        fs.rmSync(path.join(plugin.dir, ent.name), { recursive: true, force: true });
      }
      copyDirSync(chosen.path, plugin.dir);
      const restoredPj = safeReadJson(path.join(plugin.dir, 'plugin.json')) || {};
      const restoredVersion = String(restoredPj.version || '0.0.0');
      await onAfterReplace(pluginId);
      return {
        ok: true,
        pluginId,
        backupId: chosen.id,
        restoredVersion,
        message: `已回滚 ${pluginId} 至 v${restoredVersion}`,
      };
    } catch (err) {
      return { ok: false, error: 'rollback_failed', message: String(err && err.message || err) };
    } finally {
      inFlight = null;
    }
  }

  return {
    getStatus,
    checkUpdates,
    applyUpdate,
    rollbackPlugin,
  };
}

export { DSH_UPSTREAM_MAP, createDshUpstreamSync } from './dsh-upstream-sync.mjs';
