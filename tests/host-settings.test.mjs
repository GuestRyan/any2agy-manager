import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOST_SETTINGS_PANEL_ID,
  HOST_SETTINGS_TITLE,
  HOST_SETTINGS_SECTION_TITLE,
  HOST_SETTINGS_ICON_DATA_URI,
  renderHostSettingsHtml,
} from '../lib/host-settings-page.mjs';
import { LocalPanelHttpHost } from '../lib/local-http-host.mjs';
import { HOST_INTERFACES, PLUGIN_VERSION } from '../lib/panel-registry.mjs';

test('renderHostSettingsHtml 内嵌离线 Google Sans Flex 且符合 TCB Style S19 零禁令', () => {
  const html = renderHostSettingsHtml({ version: PLUGIN_VERSION });
  assert.equal(HOST_SETTINGS_PANEL_ID, '__host_settings__');
  assert.equal(HOST_SETTINGS_TITLE, '原生管理器');
  assert.equal(HOST_SETTINGS_SECTION_TITLE, '原生管理器');
  assert.equal(PLUGIN_VERSION, '1.3.0');
  const markupOnly = html.replace(/<style>[\s\S]*?<\/style>/gi, '').replace(/<script>[\s\S]*?<\/script>/gi, '');
  assert.equal((markupOnly.match(/data-focal="true"/g) || []).length, 1, '每屏仅 1 张焦点主卡');
  assert.ok(markupOnly.includes('<section class="dsnp-card hs-card" data-focal="true" aria-label="宿主状态">'));
  assert.ok(html.includes('--motion-scale:1'));
  assert.ok(html.includes('calc('), '核心动效时长须支持 --motion-scale');
  assert.ok(HOST_SETTINGS_ICON_DATA_URI.startsWith('data:image/svg+xml;base64,'));
  assert.ok(html.includes('@font-face{font-family:"Google Sans Flex"'));
  assert.ok(html.includes('data:font/woff2;base64,'));
  assert.ok(html.includes('toggle-titlebar-reload'));
  assert.ok(html.includes('btn-reload-plugins'));
  assert.ok(html.includes('btn-reload-page'));
  assert.ok(html.includes('btn-reload-app'));
  assert.ok(html.includes('btn-rescan'));
  assert.ok(html.includes('panel-list'));
  assert.ok(html.includes('插件管理'));
  assert.ok(html.includes('data-panel-settings'));
  assert.ok(html.includes('hs-right-col'));
  assert.ok(html.includes('hs-plugin-frame'));
  assert.ok(html.includes('ui/initialize'));
  assert.ok(html.includes('hsPluginSwap'));
  assert.ok(html.includes('animateLeftFlip'));
  assert.ok(html.includes('closeClearTimer'));
  assert.ok(!html.includes('.hs-right-col{display:none'), '右栏须常驻 DOM 以支持平滑进退场动画');
  assert.ok(!html.includes('hs-aurora'), 'S19 禁用全页光斑');
  assert.ok(!html.includes('hsOrbDrift0'), 'S19 禁用光斑动画');
  assert.ok(!html.includes('renderPluginAurora'), 'S19 已移除插件光斑渲染');
  assert.ok(!html.includes('.hs-btn::after'), 'S19 禁用按钮扫光伪元素');
  assert.ok(!html.includes('hs-ripple'), 'S19 禁用按钮波纹');
  assert.ok(!html.includes('hsBtnRipple'), 'S19 禁用按钮波纹动画');
  assert.ok(!html.includes('SPRING_STIFFNESS'), 'S19 禁用按钮磁吸弹簧 JS');
  assert.ok(!html.includes('SPRING_DAMPING'), 'S19 禁用按钮磁吸弹簧 JS');
  assert.ok(!html.includes('dsnpAuroraDrift'), 'S19 禁用极光漂移');
  assert.ok(!html.includes('dsnpCardEnter'), 'S19 禁用卡片入场弹跳');
  assert.ok(html.includes('tcb-style-s19'), '须声明 tcb-style-s19');
  assert.ok(html.includes('scale(var(--press-scale))'));
  assert.ok(html.includes('38px'));
  assert.ok(html.includes('translateX(16px)'));
  assert.ok(html.includes('--ease-spring'));
  assert.ok(html.includes('data-motion="full"'));
  assert.ok(html.includes('html[data-motion="off"]'));
  assert.ok(!html.includes('prefers-reduced-motion'));
  assert.ok(html.includes('html[data-embed="settings"] .hs-topbar{padding-right:56px;}'));

  // 只检查 <style> 内容避免误匹配 JS 字符串
  const styleMatch = /<style>([\s\S]*?)<\/style>/.exec(html);
  assert.ok(styleMatch, '必须包含内联 <style>');
  const css = styleMatch[1];
  assert.doesNotMatch(css, /transition\s*:\s*all\b/i);
  assert.doesNotMatch(css, /scale\(\s*0\s*\)/i);
  assert.doesNotMatch(css, /ease-in\b/i);
  assert.doesNotMatch(css, /backdrop-filter\s*:\s*none\s*!important/i);
  assert.match(css, /\.hs-card\{[^}]*\}/);
  assert.match(css, /\.tcb-card,\.dsnp-card\{[^}]*backdrop-filter:none;/);
});

test('GET /api/panels/:id/snapshot 鉴权、状态校验与快照返回', async (t) => {
  const fakePool = {
    panels: [
      { id: 'pilot', title: 'Agy-DSH通信', enabled: true, mood: 'indigo', manifestSource: 'builtin' },
      { id: 'off', title: '已停用面板', enabled: false, mood: 'slate', manifestSource: 'manifest' },
    ],
    statusAll: () => [],
    status: () => ({ phase: 'ready' }),
    openPanelData: (id) => (id === 'pilot' ? { initSnapshot: { structuredContent: { ok: true } }, snapshotAt: 12345 } : null),
    prewarm: async () => null,
  };
  const host = new LocalPanelHttpHost({ pool: fakePool, panelWaitMs: 0 });
  t.after(async () => { await host.stop(); });
  await host.start();

  assert.ok(HOST_INTERFACES.endpoints.some((e) => e.method === 'GET' && e.path === '/api/panels/:id/snapshot'));
  assert.equal((await fetch(host.origin + '/api/panels/pilot/snapshot')).status, 401);

  const auth = '?token=' + encodeURIComponent(host.token);
  assert.equal((await fetch(host.origin + '/api/panels/pilot/snapshot' + auth, { method: 'POST' })).status, 405);
  assert.equal((await fetch(host.origin + '/api/panels/unknown/snapshot' + auth)).status, 404);
  assert.equal((await fetch(host.origin + '/api/panels/off/snapshot' + auth)).status, 409);

  const res = await fetch(host.origin + '/api/panels/pilot/snapshot' + auth);
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.ok, true);
  assert.equal(json.panelId, 'pilot');
  assert.equal(json.mood, 'indigo');
  assert.equal(json.snapshotAt, 12345);
  assert.deepEqual(json.snapshot, { structuredContent: { ok: true } });
});

test('GET /host/settings 鉴权、方法校验、无明文 token 且 /api/panels 包含 mood', async (t) => {
  const fakePool = {
    panels: [
      { id: 'pilot', title: 'Agy-DSH通信', enabled: true, mood: 'indigo', manifestSource: 'builtin' },
    ],
    statusAll: () => [],
    status: (id) => (id === 'pilot' ? { phase: 'ready' } : null),
    openPanelData: () => null,
  };
  const host = new LocalPanelHttpHost({ pool: fakePool });
  t.after(async () => { await host.stop(); });
  await host.start();

  assert.ok(HOST_INTERFACES.endpoints.some((e) => e.method === 'GET' && e.path === '/host/settings'));
  assert.ok(host.hostSettingsUrl().includes('/host/settings?token='));
  assert.ok(host.hostSettingsUrl('settings').includes('&embed=settings'));

  // 未授权统一 401
  const unauth = await fetch(host.origin + '/host/settings');
  assert.equal(unauth.status, 401);

  const auth = '?token=' + encodeURIComponent(host.token);
  const wrongMethod = await fetch(host.origin + '/host/settings' + auth, { method: 'POST' });
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.get('allow'), 'GET');

  const okRes = await fetch(host.origin + '/host/settings' + auth);
  assert.equal(okRes.status, 200);
  assert.match(okRes.headers.get('content-type') || '', /text\/html/i);
  const body = await okRes.text();
  assert.ok(body.includes('原生管理器'));
  assert.ok(!body.includes('原生面板设置'));
  assert.ok(!body.includes(host.token), 'HTML 模板不得嵌入会话 token');

  const panelsRes = await (await fetch(host.origin + '/api/panels' + auth)).json();
  assert.equal(panelsRes.ok, true);
  assert.equal(panelsRes.panels[0].mood, 'indigo');
  assert.equal(panelsRes.panels[0].manifestSource, 'builtin');
});
