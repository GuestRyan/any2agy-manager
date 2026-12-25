import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAutoResumeService } from '../lib/auto-resume-service.mjs';
import { LocalPanelHttpHost } from '../lib/local-http-host.mjs';
import { renderHostSettingsHtml } from '../lib/host-settings-page.mjs';
import { buildRendererBootstrapScript, rendererCss } from '../lib/renderer-client.mjs';
import { defaultConfig, normalizeConfig, HOST_INTERFACES } from '../lib/panel-registry.mjs';

test('auto-resume 配置默认值与规范化', () => {
  const def = defaultConfig();
  assert.equal(def.autoResumeOnWeeklyReset, true);
  assert.equal(def.autoResumePrompt, '继续');
  const norm = normalizeConfig({ autoResumeOnWeeklyReset: false, autoResumePrompt: '  恢复执行  ' });
  assert.equal(norm.autoResumeOnWeeklyReset, false);
  assert.equal(norm.autoResumePrompt, '恢复执行');
});

test('HTTP /api/auto-resume* 全链路鉴权、上报、周重置检测与确认', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsnp-ar-'));
  const appDataDir = path.join(tmp, 'app');
  fs.mkdirSync(appDataDir, { recursive: true });
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  let cfg = { autoResumeOnWeeklyReset: true, autoResumePrompt: '继续' };
  const service = createAutoResumeService({
    dataDir: tmp,
    appDataDir,
    getConfig: () => cfg,
  });
  let triggerCount = 0;
  const fakePool = { panels: [], statusAll: () => [], status: () => null, openPanelData: () => null };
  const host = new LocalPanelHttpHost({
    pool: fakePool,
    autoResumeService: service,
    onAutoResumeTrigger: () => { triggerCount += 1; },
  });
  t.after(async () => { await host.stop(); });
  await host.start();

  for (const p of ['/api/auto-resume', '/api/auto-resume/report', '/api/auto-resume/ack', '/api/auto-resume/trigger', '/api/auto-resume/quota-push']) {
    assert.ok(HOST_INTERFACES.endpoints.some((e) => e.path === p), 'HOST_INTERFACES 须注册 ' + p);
  }
  assert.equal((await fetch(host.origin + '/api/auto-resume')).status, 401);

  const auth = '?token=' + encodeURIComponent(host.token);
  const postJson = async (pathname, body) => {
    const res = await fetch(host.origin + pathname + auth, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, 200);
    return res.json();
  };

  // 先上报耗尽态周额度，再上报受限任务，最后推送重置后满额快照
  const futureReset = Date.now() + 7 * 24 * 3600 * 1000;
  await postJson('/api/auto-resume/quota-push', {
    groups: [{ displayName: 'Gemini Models', buckets: [{ bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.0, resetTimeMs: Date.now() + 3600_000 }] }],
  });
  const rep = await postJson('/api/auto-resume/report', {
    cid: 'conv-1234',
    text: 'individual quota reached',
    model: 'gemini-2.5-pro',
    source: 'cdp',
  });
  assert.equal(rep.summary.pendingCount, 1);

  const resetRes = await postJson('/api/auto-resume/quota-push', {
    groups: [{ displayName: 'Gemini Models', buckets: [{ bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 1.0, resetTimeMs: futureReset }] }],
  });
  assert.equal(resetRes.resetTriggered, true);
  assert.equal(resetRes.summary.eligibleCount, 1);
  assert.ok(triggerCount >= 1);

  const task = resetRes.summary.eligibleTasks[0];
  const ack = await postJson('/api/auto-resume/ack', {
    taskKey: task.taskKey,
    cid: task.cid,
    group: task.group,
    resetEventId: task.resetEventId,
    ok: true,
    strategy: 'retry-btn',
    message: 'ok',
  });
  assert.equal(ack.summary.pendingCount, 0);
  assert.equal(ack.summary.eligibleCount, 0);

  const summary = await (await fetch(host.origin + '/api/auto-resume' + auth)).json();
  assert.equal(summary.ok, true);
  assert.equal(summary.history.length, 1);
  assert.equal(summary.history[0].strategy, 'retry-btn');
});

test('设置页包含「神奇功能」并支持跟随明暗主题', () => {
  const html = renderHostSettingsHtml({ version: '1.1.0' });
  assert.ok(html.includes('aria-label="神奇功能"'));
  assert.ok(html.includes('id="toggle-auto-resume"'));
  assert.ok(html.includes('id="input-auto-resume-prompt"'));
  assert.ok(html.includes('id="btn-auto-resume-check"'));
  assert.ok(html.includes('dsnp/host-theme'));
  assert.ok(html.includes('html[data-theme="light"] .hs-right-col'));

  const styleMatch = /<style>([\s\S]*?)<\/style>/.exec(html);
  assert.ok(styleMatch);
  assert.doesNotMatch(styleMatch[1], /transition\s*:\s*all\b/i);
  assert.doesNotMatch(styleMatch[1], /scale\(\s*0\s*\)/i);
  assert.doesNotMatch(styleMatch[1], /ease-in\b/i);

  const css = rendererCss();
  assert.ok(css.includes('html[data-dsnp-host-theme="light"]'));
  assert.doesNotMatch(css, /transition\s*:\s*all\b/i);

  const script = buildRendererBootstrapScript({
    httpOrigin: 'http://127.0.0.1:43210',
    pageToken: '0123456789abcdef',
    autoResumeEnabled: true,
    autoResumePrompt: '继续',
  });
  assert.ok(script.includes('detectHostTheme'));
  assert.ok(script.includes('dsnp/host-theme'));
  assert.ok(script.includes('checkAutoResume'));
  assert.ok(script.includes('setAutoResumeConfig'));
  assert.doesNotThrow(() => new Function(script));
});
