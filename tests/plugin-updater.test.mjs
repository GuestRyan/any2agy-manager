import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  isManagedPluginId,
  parseSemver,
  compareSemver,
  parseGithubRepo,
  discoverManagedPlugins,
  checkGithubLatest,
  createPluginUpdater,
  buildSelfUpdateHelperScript,
} from '../lib/plugin-updater.mjs';
import { McpStdioPool } from '../lib/mcp-stdio-pool.mjs';
import { LocalPanelHttpHost } from '../lib/local-http-host.mjs';

function makeTmpDir(prefix = 'dsnp-updater-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeJson(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj, null, 2), 'utf8');
}

test('isManagedPluginId 与 semver / GitHub 仓库解析支持 *2agy-*（含 dsh2agy-* 与 gpt2agy-*）', () => {
  assert.equal(isManagedPluginId('dsh2agy-xiaojiang'), true);
  assert.equal(isManagedPluginId('dsh2agy-native-panels'), true);
  assert.equal(isManagedPluginId('gpt2agy-tcbui'), true);
  assert.equal(isManagedPluginId('agy-powertools'), false);
  assert.equal(isManagedPluginId('gemini-api'), false);
  assert.equal(isManagedPluginId('../dsh2agy-evil'), false);

  assert.equal(parseSemver('v1.2.3').normalized, '1.2.3');
  assert.equal(compareSemver('1.2.0', '1.1.9'), 1);
  assert.equal(compareSemver('v1.1.0', '1.1.0'), 0);
  assert.equal(compareSemver('1.1.0-beta.1', '1.1.0'), -1);

  assert.equal(parseGithubRepo('https://github.com/GuestRyan/dsh2agy-xiaojiang.git'), 'GuestRyan/dsh2agy-xiaojiang');
  assert.equal(parseGithubRepo('GuestRyan/dsh2agy-native-panels'), 'GuestRyan/dsh2agy-native-panels');
  assert.equal(parseGithubRepo('https://evil.example.com/foo/bar'), null);
});

test('discoverManagedPlugins 仅扫描 *2agy-* 且忽略其他 agy 插件', () => {
  const root = makeTmpDir();
  const pluginsDir = path.join(root, 'plugins');
  const dataDir = path.join(root, 'data');
  writeJson(path.join(pluginsDir, 'any2agy-manager', 'plugin.json'), { name: 'any2agy-manager', displayName: '原生管理器', version: '1.2.0' });
  writeJson(path.join(pluginsDir, 'dsh2agy-legacy-demo', 'plugin.json'), { name: 'Legacy Demo', version: '1.0.0', repository: 'https://github.com/GuestRyan/dsh2agy-legacy-demo' });
  writeJson(path.join(pluginsDir, 'dsh2agy-xiaojiang', 'plugin.json'), { name: 'Xiaojiang', version: '1.1.0' });
  writeJson(path.join(pluginsDir, 'dsh2agy-ops', 'plugin.json'), { name: 'Ops', version: '0.5.11' });
  writeJson(path.join(pluginsDir, 'agy-powertools', 'plugin.json'), { name: 'Powertools', version: '2.20.25' });
  writeJson(path.join(pluginsDir, 'gemini-api', 'plugin.json'), { name: 'Gemini API', version: '2.16.0' });

  const list = discoverManagedPlugins({ pluginsDir, dataDir, env: {} });
  assert.deepEqual(list.map((p) => p.id), ['any2agy-manager', 'dsh2agy-legacy-demo', 'dsh2agy-xiaojiang', 'dsh2agy-ops']);
  assert.equal(list[0].isSelf, true);
  assert.equal(list[0].title, '原生管理器');
  assert.equal(list[0].source?.repo, 'GuestRyan/dsh2agy-native-panels');
  assert.equal(list[1].isSelf, false);
  assert.equal(list[1].source?.repo, 'GuestRyan/dsh2agy-legacy-demo');
  assert.equal(list[2].source?.repo, 'GuestRyan/dsh2agy-xiaojiang');
  assert.equal(list[3].source, null);

  fs.rmSync(root, { recursive: true, force: true });
});

test('discoverManagedPlugins 兼容旧名 dsh2agy-native-panels 并映射到同一更新源', () => {
  const root = makeTmpDir();
  const pluginsDir = path.join(root, 'plugins');
  const dataDir = path.join(root, 'data');
  writeJson(path.join(pluginsDir, 'dsh2agy-native-panels', 'plugin.json'), { name: 'Native Panels', version: '1.1.1' });
  const list = discoverManagedPlugins({ pluginsDir, dataDir, env: {} });
  assert.equal(list.length, 1);
  assert.equal(list[0].id, 'dsh2agy-native-panels');
  assert.equal(list[0].isSelf, true);
  assert.equal(list[0].source?.repo, 'GuestRyan/dsh2agy-native-panels');
  fs.rmSync(root, { recursive: true, force: true });
});

test('checkGithubLatest 优先读取 Release，404 时回退到语义化 Tag', async () => {
  const relRes = await checkGithubLatest('GuestRyan/dsh2agy-xiaojiang', {
    fetchFn: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        tag_name: 'v1.2.0',
        published_at: '2026-12-27T00:00:00Z',
        html_url: 'https://github.com/GuestRyan/dsh2agy-xiaojiang/releases/tag/v1.2.0',
        zipball_url: 'https://api.github.com/repos/GuestRyan/dsh2agy-xiaojiang/zipball/v1.2.0',
        assets: [],
      }),
    }),
  });
  assert.equal(relRes.ok, true);
  assert.equal(relRes.kind, 'release');
  assert.equal(relRes.version, '1.2.0');

  const tagRes = await checkGithubLatest('GuestRyan/dsh2agy-native-panels', {
    fetchFn: async (url) => {
      if (url.includes('/releases/latest')) return { ok: false, status: 404, json: async () => ({ message: 'Not Found' }) };
      return {
        ok: true,
        status: 200,
        json: async () => [
          { name: 'v1.0.0', zipball_url: 'https://api.github.com/repos/GuestRyan/dsh2agy-native-panels/zipball/v1.0.0' },
          { name: 'v1.2.1', zipball_url: 'https://api.github.com/repos/GuestRyan/dsh2agy-native-panels/zipball/v1.2.1' },
          { name: 'nightly', zipball_url: 'https://api.github.com/repos/GuestRyan/dsh2agy-native-panels/zipball/nightly' },
        ],
      };
    },
  });
  assert.equal(tagRes.ok, true);
  assert.equal(tagRes.kind, 'tag');
  assert.equal(tagRes.version, '1.2.1');
});

test('非宿主插件更新全流程：检查 → 下载校验 → 备份替换保留 node_modules → 回滚恢复', async () => {
  const root = makeTmpDir();
  const pluginsDir = path.join(root, 'plugins');
  const dataDir = path.join(root, 'data');
  const targetDir = path.join(pluginsDir, 'dsh2agy-xiaojiang');
  writeJson(path.join(targetDir, 'plugin.json'), { name: 'Xiaojiang', version: '1.1.0' });
  fs.mkdirSync(path.join(targetDir, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'dist', 'mcp-server.mjs'), 'export const ver = "1.1.0";\n', 'utf8');
  fs.mkdirSync(path.join(targetDir, 'node_modules', 'keep-me'), { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'node_modules', 'keep-me', 'index.js'), 'module.exports = 1;\n', 'utf8');

  let beforeCalled = 0;
  let afterCalled = 0;
  const updater = createPluginUpdater({
    env: { GITHUB_TOKEN: 'test-token' },
    pluginsDir,
    dataDir,
    fetchFn: async (url) => {
      if (url.includes('/releases/latest')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            tag_name: 'v1.2.0',
            zipball_url: 'https://api.github.com/repos/GuestRyan/dsh2agy-xiaojiang/zipball/v1.2.0',
            assets: [],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => Buffer.from('FAKEZIP'),
      };
    },
    extractZipFn: async (_zipPath, destDir) => {
      const inner = path.join(destDir, 'GuestRyan-dsh2agy-xiaojiang-abc123');
      writeJson(path.join(inner, 'plugin.json'), { name: 'Xiaojiang', version: '1.2.0' });
      fs.mkdirSync(path.join(inner, 'dist'), { recursive: true });
      fs.writeFileSync(path.join(inner, 'dist', 'mcp-server.mjs'), 'export const ver = "1.2.0";\n', 'utf8');
    },
    onBeforeReplace: async () => { beforeCalled += 1; },
    onAfterReplace: async () => { afterCalled += 1; },
  });

  const checked = await updater.checkUpdates({ force: true });
  assert.equal(checked.ok, true);
  assert.equal(checked.updateCount, 1);
  assert.equal(checked.plugins[0].status, 'update_available');

  const applied = await updater.applyUpdate({ pluginId: 'dsh2agy-xiaojiang' });
  assert.equal(applied.ok, true);
  assert.equal(applied.fromVersion, '1.1.0');
  assert.equal(applied.toVersion, '1.2.0');
  assert.equal(beforeCalled, 1);
  assert.equal(afterCalled, 1);
  assert.equal(JSON.parse(fs.readFileSync(path.join(targetDir, 'plugin.json'), 'utf8')).version, '1.2.0');
  assert.equal(fs.existsSync(path.join(targetDir, 'node_modules', 'keep-me', 'index.js')), true);

  const rolled = await updater.rollbackPlugin({ pluginId: 'dsh2agy-xiaojiang' });
  assert.equal(rolled.ok, true);
  assert.equal(rolled.restoredVersion, '1.1.0');
  assert.equal(JSON.parse(fs.readFileSync(path.join(targetDir, 'plugin.json'), 'utf8')).version, '1.1.0');

  fs.rmSync(root, { recursive: true, force: true });
});

test('宿主自更新生成 update-helper.cjs 并返回 selfUpdate 标记', async () => {
  const root = makeTmpDir();
  const pluginsDir = path.join(root, 'plugins');
  const dataDir = path.join(root, 'data');
  const selfDir = path.join(pluginsDir, 'any2agy-manager');
  writeJson(path.join(selfDir, 'plugin.json'), { name: 'any2agy-manager', displayName: '原生管理器', version: '1.1.1' });

  const updater = createPluginUpdater({
    env: { GITHUB_TOKEN: 'test-token' },
    pluginsDir,
    dataDir,
    dryRunSelfUpdate: true,
    fetchFn: async (url) => {
      if (url.includes('/releases/latest')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            tag_name: 'v1.2.0',
            zipball_url: 'https://api.github.com/repos/GuestRyan/dsh2agy-native-panels/zipball/v1.2.0',
            assets: [],
          }),
        };
      }
      return { ok: true, status: 200, arrayBuffer: async () => Buffer.from('FAKEZIP') };
    },
    extractZipFn: async (_zipPath, destDir) => {
      const inner = path.join(destDir, 'GuestRyan-dsh2agy-native-panels-def456');
      writeJson(path.join(inner, 'plugin.json'), { name: 'Native Panels', version: '1.2.0' });
    },
  });

  const res = await updater.applyUpdate({ pluginId: 'any2agy-manager', forceCheck: true });
  assert.equal(res.ok, true);
  assert.equal(res.selfUpdate, true);
  assert.equal(fs.existsSync(path.join(dataDir, 'update-helper.cjs')), true);
  const helperSrc = buildSelfUpdateHelperScript({
    waitPid: 12345,
    stagingDir: '/tmp/s',
    targetDir: '/tmp/t',
    backupDir: '/tmp/b',
    receiptPath: '/tmp/r.json',
    pluginId: 'any2agy-manager',
    fromVersion: '1.1.1',
    toVersion: '1.2.0',
  });
  assert.match(helperSrc, /WAIT_PID = 12345/);

  fs.rmSync(root, { recursive: true, force: true });
});

test('HTTP /api/updates/* 路由鉴权、非 dsh2agy 拒绝与状态返回', async () => {
  const root = makeTmpDir();
  const pluginsDir = path.join(root, 'plugins');
  const dataDir = path.join(root, 'data');
  writeJson(path.join(pluginsDir, 'dsh2agy-xiaojiang', 'plugin.json'), { name: 'Xiaojiang', version: '1.1.0' });

  const pool = new McpStdioPool({ panels: [] });
  const pluginUpdater = createPluginUpdater({
    env: { GITHUB_TOKEN: 'test-token' },
    pluginsDir,
    dataDir,
    fetchFn: async () => ({
      ok: true,
      status: 200,
      json: async () => ({ tag_name: 'v1.1.0', assets: [] }),
    }),
  });
  const host = new LocalPanelHttpHost({ pool, pluginUpdater });
  await host.start();
  try {
    const unauth = await fetch(`${host.origin}/api/updates/status`);
    assert.equal(unauth.status, 401);

    const statusRes = await fetch(`${host.origin}/api/updates/status?token=${encodeURIComponent(host.token)}`);
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.ok, true);
    assert.equal(statusJson.scope, 'dsh2agy-github-pilot');
    assert.equal(statusJson.plugins.length, 1);

    const badId = await fetch(`${host.origin}/api/updates/check?token=${encodeURIComponent(host.token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pluginId: 'agy-powertools' }),
    });
    assert.equal(badId.status, 400);

    const checkRes = await fetch(`${host.origin}/api/updates/check?token=${encodeURIComponent(host.token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: true }),
    });
    assert.equal(checkRes.status, 200);
    const checkJson = await checkRes.json();
    assert.equal(checkJson.ok, true);
    assert.equal(checkJson.plugins[0].status, 'up_to_date');
  } finally {
    await host.stop();
    await pool.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});
