import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DSH_UPSTREAM_MAP,
  DSH_MANAGED_IDS,
  classifyDshRisk,
  computeKeyFilesHash,
  findUnadaptedDeepseekDeps,
  createDshUpstreamSync,
} from '../lib/dsh-upstream-sync.mjs';

function makeTempWorkspace() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-upstream-test-'));
  const pluginsDir = path.join(root, 'plugins');
  const upstreamRoot = path.join(root, 'upstream');
  const dataDir = path.join(root, 'data');
  fs.mkdirSync(pluginsDir, { recursive: true });
  fs.mkdirSync(upstreamRoot, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });
  return { root, pluginsDir, upstreamRoot, dataDir, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

function writeJson(filePath, obj) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(obj, null, 2) + '\n', 'utf8');
}

function writeText(filePath, text) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, text, 'utf8');
}

test('DSH_UPSTREAM_MAP strictly covers only the 3 migrated plugins', () => {
  assert.deepEqual([...DSH_MANAGED_IDS].sort(), [
    'dsh2agy-genui',
    'dsh2agy-prime-memory',
    'dsh2agy-workbuddy-connect',
  ]);
  assert.equal(DSH_UPSTREAM_MAP['dsh2agy-prime-memory'].bridgeMode, 'thin-ref');
  assert.equal(DSH_UPSTREAM_MAP['dsh2agy-workbuddy-connect'].bridgeMode, 'vendor-copy');
  assert.equal(DSH_UPSTREAM_MAP['dsh2agy-genui'].bridgeMode, 'bundle-build');
  assert.equal(DSH_UPSTREAM_MAP['dsh2agy-ops'], undefined);
});

test('two-factor change detection: version and key-file sha256 hash', async () => {
  const ws = makeTempWorkspace();
  try {
    const upDir = path.join(ws.upstreamRoot, 'dsh-prime-memory');
    const plDir = path.join(ws.pluginsDir, 'dsh2agy-prime-memory');
    writeJson(path.join(plDir, 'plugin.json'), { name: 'dsh2agy-prime-memory', version: '0.37.0' });
    writeJson(path.join(upDir, 'package.json'), { name: 'dsh-prime-memory', version: '0.37.0', dependencies: { '@deepseek-ai/schemastery': '^3.18.4' } });
    writeText(path.join(upDir, 'dist', 'index.js'), 'export const v = 1;\n');

    const sync = createDshUpstreamSync({
      dataDir: ws.dataDir,
      pluginsDir: ws.pluginsDir,
      upstreamRoot: ws.upstreamRoot,
      upstreamMap: { 'dsh2agy-prime-memory': { ...DSH_UPSTREAM_MAP['dsh2agy-prime-memory'], localRepoDir: null } },
      smokeCheckFn: async () => ({ ok: true, toolCount: 3 }),
      checkRepoDirtyFn: async () => false,
    });

    const first = await sync.checkDshUpstream();
    assert.equal(first.ok, true);
    assert.equal(first.plugins[0].hasUpdate, true);
    assert.equal(first.plugins[0].tier, 1);
    assert.equal(first.plugins[0].policy, 'safe-auto');
    const h1 = first.plugins[0].dshUpstreamHash;
    assert.ok(h1 && h1.length === 16);

    const synced = await sync.syncDshUpstream({ pluginId: 'dsh2agy-prime-memory' });
    assert.equal(synced.ok, true);
    assert.equal(synced.tier, 1);

    // Same version, hash-only change
    writeText(path.join(upDir, 'dist', 'index.js'), 'export const v = 2;\n');
    const secondHash = computeKeyFilesHash(upDir, ['package.json', 'dist/index.js']).hash;
    assert.notEqual(secondHash, h1);
  } finally {
    ws.cleanup();
  }
});

test('risk classification: Tier 1 / Tier 2 / Tier 3 (major, unadapted dep, dirty repo)', () => {
  const thin = DSH_UPSTREAM_MAP['dsh2agy-prime-memory'];
  const vendor = DSH_UPSTREAM_MAP['dsh2agy-workbuddy-connect'];

  assert.equal(classifyDshRisk({ entry: thin, syncedVersion: '0.37.0', upstreamVersion: '0.37.1', unadaptedDeps: [], dirtyRepo: false, hasChange: true }).tier, 1);
  assert.equal(classifyDshRisk({ entry: vendor, syncedVersion: '5.43.4', upstreamVersion: '5.44.0', unadaptedDeps: [], dirtyRepo: false, hasChange: true }).tier, 2);
  assert.equal(classifyDshRisk({ entry: thin, syncedVersion: '0.37.0', upstreamVersion: '1.0.0', unadaptedDeps: [], dirtyRepo: false, hasChange: true }).tier, 3);
  assert.equal(classifyDshRisk({ entry: thin, syncedVersion: '0.37.0', upstreamVersion: '0.37.1', unadaptedDeps: ['@deepseek-ai/new-internal'], dirtyRepo: false, hasChange: true }).tier, 3);
  assert.equal(classifyDshRisk({ entry: thin, syncedVersion: '0.37.0', upstreamVersion: '0.37.1', unadaptedDeps: [], dirtyRepo: true, hasChange: true }).tier, 3);

  assert.deepEqual(
    findUnadaptedDeepseekDeps({
      dependencies: { '@deepseek-ai/schemastery': '^3.0.0', '@deepseek-ai/dsh-foo': '^1.0.0' },
      peerDependencies: { '@deepseek-ai/dsh-bar': '^2.0.0' },
    }, thin.allowedDeepseekDeps),
    ['@deepseek-ai/dsh-bar', '@deepseek-ai/dsh-foo'],
  );
});

test('Tier 3 blocks sync on unadapted @deepseek-ai/* dependency without touching plugin', async () => {
  const ws = makeTempWorkspace();
  try {
    const upDir = path.join(ws.upstreamRoot, 'dsh-prime-memory');
    const plDir = path.join(ws.pluginsDir, 'dsh2agy-prime-memory');
    writeJson(path.join(plDir, 'plugin.json'), { name: 'dsh2agy-prime-memory', version: '0.37.0' });
    writeText(path.join(plDir, 'marker.txt'), 'original');
    writeJson(path.join(upDir, 'package.json'), {
      name: 'dsh-prime-memory',
      version: '0.38.0',
      dependencies: { '@deepseek-ai/unknown-core': '^1.0.0' },
    });

    const sync = createDshUpstreamSync({
      dataDir: ws.dataDir,
      pluginsDir: ws.pluginsDir,
      upstreamRoot: ws.upstreamRoot,
      upstreamMap: { 'dsh2agy-prime-memory': { ...DSH_UPSTREAM_MAP['dsh2agy-prime-memory'], localRepoDir: null } },
      smokeCheckFn: async () => ({ ok: true, toolCount: 2 }),
      checkRepoDirtyFn: async () => false,
    });

    const res = await sync.syncDshUpstream({ pluginId: 'dsh2agy-prime-memory' });
    assert.equal(res.ok, false);
    assert.equal(res.tier, 3);
    assert.equal(res.policy, 'notify-only');
    assert.equal(res.error, 'notify_only');
    assert.equal(fs.readFileSync(path.join(plDir, 'marker.txt'), 'utf8'), 'original');
  } finally {
    ws.cleanup();
  }
});

test('Tier 2 staging smoke failure leaves original plugin untouched; successful sync can rollback', async () => {
  const ws = makeTempWorkspace();
  try {
    const upDir = path.join(ws.upstreamRoot, 'dsh-connect-workbuddy');
    const plDir = path.join(ws.pluginsDir, 'dsh2agy-workbuddy-connect');
    writeJson(path.join(plDir, 'plugin.json'), { name: 'dsh2agy-workbuddy-connect', version: '5.43.4' });
    writeText(path.join(plDir, 'vendor', 'dsh-connect-workbuddy', 'lib', 'index.js'), 'OLD_VENDOR');
    writeJson(path.join(upDir, 'package.json'), { name: 'dsh-connect-workbuddy', version: '5.43.5' });
    writeText(path.join(upDir, 'lib', 'index.js'), 'NEW_VENDOR');

    const failSync = createDshUpstreamSync({
      dataDir: ws.dataDir,
      pluginsDir: ws.pluginsDir,
      upstreamRoot: ws.upstreamRoot,
      upstreamMap: { 'dsh2agy-workbuddy-connect': { ...DSH_UPSTREAM_MAP['dsh2agy-workbuddy-connect'], localRepoDir: null } },
      smokeCheckFn: async () => ({ ok: false, error: 'boom', message: 'simulated failure' }),
      checkRepoDirtyFn: async () => false,
    });

    const failed = await failSync.syncDshUpstream({ pluginId: 'dsh2agy-workbuddy-connect' });
    assert.equal(failed.ok, false);
    assert.equal(failed.error, 'smoke_check_failed');
    assert.equal(fs.readFileSync(path.join(plDir, 'vendor', 'dsh-connect-workbuddy', 'lib', 'index.js'), 'utf8'), 'OLD_VENDOR');

    let hookCalled = false;
    const okSync = createDshUpstreamSync({
      dataDir: ws.dataDir,
      pluginsDir: ws.pluginsDir,
      upstreamRoot: ws.upstreamRoot,
      upstreamMap: { 'dsh2agy-workbuddy-connect': { ...DSH_UPSTREAM_MAP['dsh2agy-workbuddy-connect'], localRepoDir: null } },
      smokeCheckFn: async () => ({ ok: true, toolCount: 4 }),
      postSyncHook: async () => { hookCalled = true; },
      checkRepoDirtyFn: async () => false,
    });

    const succeeded = await okSync.syncDshUpstream({ pluginId: 'dsh2agy-workbuddy-connect' });
    assert.equal(succeeded.ok, true);
    assert.equal(hookCalled, true);
    assert.equal(fs.readFileSync(path.join(plDir, 'vendor', 'dsh-connect-workbuddy', 'lib', 'index.js'), 'utf8'), 'NEW_VENDOR');

    const rolled = await okSync.rollbackDshUpstream({ pluginId: 'dsh2agy-workbuddy-connect' });
    assert.equal(rolled.ok, true);
    assert.equal(fs.readFileSync(path.join(plDir, 'vendor', 'dsh-connect-workbuddy', 'lib', 'index.js'), 'utf8'), 'OLD_VENDOR');
  } finally {
    ws.cleanup();
  }
});

test('calibrated allowlist passes known baseline deps and blocks new unknown @deepseek-ai/* deps', () => {
  const pm = DSH_UPSTREAM_MAP['dsh2agy-prime-memory'];
  const wb = DSH_UPSTREAM_MAP['dsh2agy-workbuddy-connect'];
  const gu = DSH_UPSTREAM_MAP['dsh2agy-genui'];

  assert.deepEqual(findUnadaptedDeepseekDeps({ peerDependencies: { '@deepseek-ai/cordis': '*', '@deepseek-ai/dsh-llm': '*' } }, pm.allowedDeepseekDeps), []);
  assert.deepEqual(findUnadaptedDeepseekDeps({ peerDependencies: { '@deepseek-ai/dsh-llm-pi-ai': '*' } }, wb.allowedDeepseekDeps), []);
  assert.deepEqual(findUnadaptedDeepseekDeps({ dependencies: { '@deepseek-ai/schemastery': '^3.20.1' } }, gu.allowedDeepseekDeps), []);
  assert.deepEqual(findUnadaptedDeepseekDeps({ peerDependencies: { '@deepseek-ai/cordis': '*', '@deepseek-ai/dsh-brand-new': '*' } }, gu.allowedDeepseekDeps), ['@deepseek-ai/dsh-brand-new']);
  assert.equal(classifyDshRisk({ entry: wb, syncedVersion: '0.1.0', upstreamVersion: '5.43.4', unadaptedDeps: [], dirtyRepo: false, hasChange: true }).tier, 3);
});
