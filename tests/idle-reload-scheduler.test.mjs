import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  isLoopbackAddress,
  isActiveRunState,
  writeReloadBridgeDescriptor,
  readReloadBridgeDescriptor,
  removeOwnReloadBridgeDescriptor,
  readLastScheduledReload,
  queryActiveConversations,
  createIdleReloadScheduler,
} from '../lib/idle-reload-scheduler.mjs';
import { LocalPanelHttpHost } from '../lib/local-http-host.mjs';
import { runReloadCli } from '../scripts/reload-cli.mjs';

function makeTmpDir(t, prefix = 'dsnp-idle-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } });
  return dir;
}

function fakeResponse(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() { return payload === undefined ? '' : JSON.stringify(payload); },
  };
}

test('isLoopbackAddress / isActiveRunState 与 reload-bridge.json 所有权管理', (t) => {
  const dir = makeTmpDir(t);
  assert.equal(isLoopbackAddress('127.0.0.1:43210'), true);
  assert.equal(isLoopbackAddress('localhost:8080'), true);
  assert.equal(isLoopbackAddress('[::1]:12345'), true);
  assert.equal(isLoopbackAddress('192.168.1.1:8080'), false);
  assert.equal(isLoopbackAddress('evil.com:443'), false);
  assert.equal(isLoopbackAddress('127.0.0.1:0'), false);
  assert.equal(isLoopbackAddress('127.0.0.1:70000'), false);
  assert.equal(isLoopbackAddress('http://127.0.0.1:8080'), false);
  assert.equal(isLoopbackAddress('127.0.0.1:8080/path'), false);

  assert.equal(isActiveRunState('RUN_STATE_IDLE'), false);
  assert.equal(isActiveRunState(''), false);
  assert.equal(isActiveRunState('RUN_STATE_RUNNING'), true);
  assert.equal(isActiveRunState('RUN_STATE_CANCELLING'), true);

  assert.equal(writeReloadBridgeDescriptor({ dataDir: dir, url: 'http://example.com:80', token: 't'.repeat(32), pid: 100 }), false);
  assert.equal(writeReloadBridgeDescriptor({ dataDir: dir, url: 'http://127.0.0.1:45678/', token: 't'.repeat(32), pid: 100 }), true);
  const desc = readReloadBridgeDescriptor(dir);
  assert.equal(desc.pid, 100);
  assert.equal(desc.url, 'http://127.0.0.1:45678');
  assert.equal(desc.token, 't'.repeat(32));
  assert.equal(removeOwnReloadBridgeDescriptor({ dataDir: dir, pid: 999 }), false);
  assert.ok(readReloadBridgeDescriptor(dir));
  assert.equal(removeOwnReloadBridgeDescriptor({ dataDir: dir, pid: 100 }), true);
  assert.equal(readReloadBridgeDescriptor(dir), null);
});

test('queryActiveConversations 支持分页、调用者、近期子会话与 fail-closed 报错', async () => {
  const nonLoop = await queryActiveConversations({ lsAddress: '10.0.0.5:9000', csrfToken: 'secret-tok' });
  assert.equal(nonLoop.ok, false);
  assert.equal(nonLoop.error, 'invalid_ls_address');

  const noTok = await queryActiveConversations({ lsAddress: '127.0.0.1:9000', csrfToken: '' });
  assert.equal(noTok.ok, false);
  assert.equal(noTok.error, 'missing_credentials');

  const nowIso = new Date().toISOString();
  const seenBodies = [];
  const res = await queryActiveConversations({
    lsAddress: '127.0.0.1:9000',
    csrfToken: 'secret-tok',
    callerConversationId: 'caller-1',
    fetchImpl: async (url, init) => {
      const body = JSON.parse(init.body);
      seenBodies.push({ url, body, csrf: init.headers['x-antigravity-csrf-token'] });
      if (url.endsWith('/GetConversation')) {
        return fakeResponse(200, { id: 'caller-1', state: { runState: 'RUN_STATE_RUNNING', updateTime: nowIso } });
      }
      if (body.parentConversationId === 'parent-a') {
        return fakeResponse(200, {
          conversations: [{ id: 'child-run', metadata: { parentConversationId: 'parent-a' }, state: { runState: 'RUN_STATE_CANCELLING', updateTime: nowIso } }],
        });
      }
      if (body.parentConversationId) {
        return fakeResponse(200, { conversations: [] });
      }
      if (!body.pageToken) {
        return fakeResponse(200, {
          conversations: [{ id: 'parent-a', annotations: { title: 'Parent A' }, state: { runState: 'RUN_STATE_IDLE', updateTime: nowIso } }],
          nextPageToken: 'p2',
        });
      }
      return fakeResponse(200, {
        conversations: [{ id: 'top-run', annotations: { title: 'Top Run' }, state: { runState: 'RUN_STATE_RUNNING', updateTime: nowIso } }],
      });
    },
  });

  assert.equal(res.ok, true);
  assert.equal(res.activeCount, 3);
  const ids = res.activeConversations.map((c) => c.id).sort();
  assert.deepEqual(ids, ['caller-1', 'child-run', 'top-run']);
  assert.equal(res.activeConversations.find((c) => c.id === 'caller-1').isCaller, true);
  assert.equal(res.activeConversations.find((c) => c.id === 'child-run').isChild, true);
  assert.equal(seenBodies.every((b) => b.csrf === 'secret-tok'), true);
  assert.equal(JSON.stringify(res).includes('secret-tok'), false);

  const fail500 = await queryActiveConversations({
    lsAddress: '127.0.0.1:9000',
    csrfToken: 'secret-tok',
    fetchImpl: async () => fakeResponse(500, { error: 'boom' }),
  });
  assert.equal(fail500.ok, false);
  assert.equal(fail500.error, 'conversation_service_error');
});

test('createIdleReloadScheduler 空闲防抖、取消、超时、取代与零凭据落盘', async (t) => {
  const dir = makeTmpDir(t);
  const SECRET = 'super-secret-csrf-1234567890';
  let activeCount = 1;
  let queryOk = true;
  let clock = 1_700_000_000_000;
  const execCalls = [];
  const scheduler = createIdleReloadScheduler({
    dataDir: dir,
    now: () => clock,
    minSettleMs: 100,
    defaultSettleMs: 120,
    minPollMs: 15,
    defaultPollMs: 20,
    queryActive: async () => {
      if (!queryOk) return { ok: false, error: 'conversation_service_error', message: 'offline' };
      return {
        ok: true,
        activeCount,
        activeConversations: activeCount > 0 ? [{ id: 'c1', runState: 'RUN_STATE_RUNNING' }] : [],
      };
    },
    reloadController: {
      execute: async (mode) => { execCalls.push(mode); return { ok: true, mode }; },
    },
  });
  t.after(() => scheduler.stop());

  // 初始不可达直接拒绝
  queryOk = false;
  const bad = await scheduler.schedule({ mode: 'app', lsAddress: '127.0.0.1:9999', csrfToken: SECRET });
  assert.equal(bad.ok, false);
  assert.equal(bad.error, 'conversation_service_unreachable');
  queryOk = true;

  // 预约并在活跃期保持等待
  const sched = await scheduler.schedule({
    mode: 'app',
    lsAddress: '127.0.0.1:9999',
    csrfToken: SECRET,
    settleMs: 100,
    pollIntervalMs: 20,
    timeoutMs: 10_000,
    reason: 'test-idle',
  });
  assert.equal(sched.ok, true);
  assert.equal(sched.schedule.status, 'waiting_for_idle');
  assert.equal(JSON.stringify(sched).includes(SECRET), false);
  assert.equal(fs.readFileSync(path.join(dir, 'last-scheduled-reload.json'), 'utf8').includes(SECRET), false);

  await new Promise((r) => setTimeout(r, 45));
  assert.equal(execCalls.length, 0);

  // 转空闲后先经过一次探测，未满 settleMs 前不触发；中途抖动会重置计数
  activeCount = 0;
  clock += 30;
  await new Promise((r) => setTimeout(r, 35));
  assert.equal(execCalls.length, 0);
  activeCount = 1;
  clock += 40;
  await new Promise((r) => setTimeout(r, 35));
  assert.equal(execCalls.length, 0);

  // 真正空闲并超过 settleMs + 连续 2 次空闲后触发
  activeCount = 0;
  clock += 30;
  await new Promise((r) => setTimeout(r, 35));
  clock += 150;
  await new Promise((r) => setTimeout(r, 45));
  assert.deepEqual(execCalls, ['app']);
  const last = readLastScheduledReload(dir);
  assert.equal(last.status, 'triggered');
  assert.equal(JSON.stringify(last).includes(SECRET), false);
  assert.equal(scheduler.status().pending, null);

  // 测试取消与超时
  activeCount = 1;
  const s2 = await scheduler.schedule({ mode: 'plugins', lsAddress: '127.0.0.1:9999', csrfToken: SECRET, pollIntervalMs: 20, timeoutMs: 10_000 });
  assert.equal(s2.ok, true);
  const cancelled = scheduler.cancel('manual');
  assert.equal(cancelled.cancelled, true);
  assert.equal(cancelled.schedule.status, 'cancelled');

  const s3 = await scheduler.schedule({ mode: 'page', lsAddress: '127.0.0.1:9999', csrfToken: SECRET, pollIntervalMs: 20, timeoutMs: 5000 });
  assert.equal(s3.ok, true);
  clock += 6000;
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(scheduler.status().pending, null);
  assert.equal(readLastScheduledReload(dir).status, 'expired');
});

test('HTTP /api/reload/schedule 与 /api/reload Bearer controlToken 隔离鉴权 + CLI 端到端', async (t) => {
  const dir = makeTmpDir(t);
  const fakePool = { panels: [], statusAll: () => [], status: () => null, openPanelData: () => null };
  const executed = [];
  let activeCount = 1;
  const scheduler = createIdleReloadScheduler({
    dataDir: dir,
    queryActive: async () => ({
      ok: true,
      activeCount,
      activeConversations: activeCount > 0 ? [{ id: 'active-1', runState: 'RUN_STATE_RUNNING' }] : [],
    }),
    reloadController: { execute: async (mode) => { executed.push(mode); return { ok: true, mode }; } },
  });
  t.after(() => scheduler.stop());

  const host = new LocalPanelHttpHost({
    pool: fakePool,
    idleReloadScheduler: scheduler,
    onReload: async (mode) => { executed.push('direct:' + mode); return { ok: true, mode }; },
  });
  await host.start();
  t.after(() => host.stop());

  writeReloadBridgeDescriptor({ dataDir: dir, url: host.origin, token: host.controlToken, pid: process.pid });

  // 未授权与 eventToken 均 401
  assert.equal((await fetch(host.origin + '/api/reload/schedule')).status, 401);
  assert.equal((await fetch(host.origin + '/api/reload/schedule', {
    headers: { Authorization: `Bearer ${host.eventToken}` },
  })).status, 401);
  assert.equal((await fetch(host.origin + '/api/reload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${host.eventToken}` },
  })).status, 401);

  // CLI --help
  const out = [];
  const helpRes = await runReloadCli(['--help'], { writeOut: (s) => out.push(s) });
  assert.equal(helpRes.exitCode, 0);
  assert.ok(out[0].includes('schedule'));

  const env = {
    ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:44444',
    ANTIGRAVITY_CSRF_TOKEN: 'cli-secret-token',
    ANTIGRAVITY_CONVERSATION_ID: 'active-1',
  };
  const queryActive = async () => ({
    ok: true,
    activeCount,
    activeConversations: activeCount > 0 ? [{ id: 'active-1', runState: 'RUN_STATE_RUNNING' }] : [],
  });

  // reload --mode app --now 在有活跃对话时拒绝（exitCode 2）
  const refuseRes = await runReloadCli(['reload', '--mode', 'app', '--now', '--data-dir', dir], { env, queryActive, writeOut: () => {} });
  assert.equal(refuseRes.exitCode, 2);
  assert.equal(refuseRes.payload.error, 'active_conversations_present');

  // check
  const checkRes = await runReloadCli(['check', '--data-dir', dir], { env, queryActive, writeOut: () => {} });
  assert.equal(checkRes.exitCode, 0);
  assert.equal(checkRes.payload.conversationCheck.activeCount, 1);
  assert.equal(checkRes.payload.sidecar.reachable, true);

  // schedule -> status -> cancel
  const schedRes = await runReloadCli(['schedule', '--mode', 'app', '--settle-sec', '4', '--reason', 'smoke', '--data-dir', dir], { env, queryActive, writeOut: () => {} });
  assert.equal(schedRes.exitCode, 0);
  assert.equal(schedRes.payload.scheduled, true);
  assert.equal(JSON.stringify(schedRes.payload).includes('cli-secret-token'), false);
  assert.equal(JSON.stringify(schedRes.payload).includes(host.controlToken), false);

  const statRes = await runReloadCli(['status', '--data-dir', dir], { env, queryActive, writeOut: () => {} });
  assert.equal(statRes.exitCode, 0);
  assert.equal(statRes.payload.via, 'sidecar');
  assert.equal(statRes.payload.pending.status, 'waiting_for_idle');

  const cancelRes = await runReloadCli(['cancel', '--data-dir', dir], { env, queryActive, writeOut: () => {} });
  assert.equal(cancelRes.exitCode, 0);
  assert.equal(cancelRes.payload.cancelled, true);

  // controlToken 可直接调用 POST /api/reload
  const directReload = await fetch(host.origin + '/api/reload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${host.controlToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'plugins' }),
  });
  assert.equal(directReload.status, 200);
  assert.deepEqual(executed, ['direct:plugins']);
});
