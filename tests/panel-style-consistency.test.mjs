import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderHostSettingsHtml } from '../lib/host-settings-page.mjs';
import { buildTcbPanelStylesheet } from '../lib/panel-style-spec.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..');

function readNoBom(absPath) {
  const buf = fs.readFileSync(absPath);
  assert.equal(
    buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf,
    false,
    `${absPath} 必须为 UTF-8 无 BOM`,
  );
  return buf.toString('utf8');
}

function extractCss(filePath, content) {
  if (filePath.endsWith('.html')) {
    const blocks = [...content.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
    return blocks.join('\n');
  }
  return content;
}

const BANNED_CONTENT_PATTERNS = [
  { label: 'dsnpAuroraDrift', re: /dsnpAuroraDrift/ },
  { label: 'dsnpCardEnter', re: /dsnpCardEnter/ },
  { label: 'hs-aurora', re: /hs-aurora/ },
  { label: 'hs-orb', re: /hs-orb\b/ },
  { label: 'hsOrbDrift', re: /hsOrbDrift/ },
  { label: 'hs-ripple', re: /hs-ripple/ },
  { label: 'SPRING_STIFFNESS', re: /SPRING_STIFFNESS/ },
  { label: 'tcb-s17 尾部补丁', re: /\/\*tcb-s17\*\// },
  { label: 'Google Sans Flex Variable', re: /Google Sans Flex Variable/ },
];

const BANNED_CSS_PATTERNS = [
  { label: 'transition: all', re: /transition\s*:\s*all\b/i },
  { label: 'ease-in', re: /\bease-in\b/i },
  { label: 'prefers-reduced-motion', re: /prefers-reduced-motion/i },
  { label: 'translateY(-2.5px)', re: /translateY\(\s*-2\.5px\s*\)/i },
  { label: 'translateY(-1px)', re: /translateY\(\s*-1px\s*\)/i },
  { label: 'scale(0)', re: /scale\(\s*0\s*\)/i },
  { label: 'scale(0.95)', re: /scale\(\s*0?\.95\s*\)/i },
  { label: 'scale(0.97)', re: /scale\(\s*0?\.97\s*\)/i },
  { label: 'scale(0.98)', re: /scale\(\s*0?\.98\s*\)/i },
  { label: 'Inter 字体', re: /font-family\s*:[^;{}]*\bInter\b/i },
];

const PANEL_TARGETS = [
  { name: 'panel-style-spec.mjs', absPath: path.join(repoRoot, 'lib', 'panel-style-spec.mjs'), requireRawLight: false, requireRawGutter: false },
  { name: 'host-settings-page.mjs', absPath: path.join(repoRoot, 'lib', 'host-settings-page.mjs'), requireRawLight: false, requireRawGutter: true },
  { name: 'panel-starter/app.html', absPath: path.join(repoRoot, 'examples', 'panel-starter', 'app.html'), requireRawLight: true, requireRawGutter: true },
  { name: 'dsh2agy-pilot/src/app.html', absPath: path.resolve(repoRoot, '..', 'dsh2agy-pilot', 'src', 'app.html'), requireRawLight: true, requireRawGutter: true },
  { name: 'dsh2agy-prime-memory/dist/explorer-app.html', absPath: path.resolve(repoRoot, '..', 'dsh2agy-prime-memory', 'dist', 'explorer-app.html'), requireRawLight: true, requireRawGutter: true },
  { name: 'dsh2agy-xiaojiang/dist/xiaojiang-app.html', absPath: path.resolve(repoRoot, '..', 'dsh2agy-xiaojiang', 'dist', 'xiaojiang-app.html'), requireRawLight: true, requireRawGutter: true },
  { name: 'dsh2agy-workbuddy-connect/dist/workbuddy-app.html', absPath: 'D:/Code/dsh2agy-workbuddy-connect/dist/workbuddy-app.html', requireRawLight: true, requireRawGutter: true },
];

const MANIFEST_TARGETS = [
  { name: 'panel-starter', absPath: path.join(repoRoot, 'examples', 'panel-starter', 'native-panel.json'), mood: 'blue' },
  { name: 'dsh2agy-pilot', absPath: path.resolve(repoRoot, '..', 'dsh2agy-pilot', 'native-panel.json'), mood: 'indigo' },
  { name: 'dsh2agy-prime-memory', absPath: path.resolve(repoRoot, '..', 'dsh2agy-prime-memory', 'native-panel.json'), mood: 'emerald' },
  { name: 'dsh2agy-xiaojiang', absPath: path.resolve(repoRoot, '..', 'dsh2agy-xiaojiang', 'native-panel.json'), mood: 'blue' },
  { name: 'dsh2agy-workbuddy-connect', absPath: 'D:/Code/dsh2agy-workbuddy-connect/native-panel.json', mood: 'amber' },
];

test('全部托管面板源码与运行时输出符合 TCB Style S19 一致性门禁', () => {
  for (const target of PANEL_TARGETS) {
    if (!fs.existsSync(target.absPath)) continue;
    const raw = readNoBom(target.absPath);
    const css = target.name === 'panel-style-spec.mjs'
      ? buildTcbPanelStylesheet(null, { panelId: 'manager', mood: 'blue' })
      : target.name === 'host-settings-page.mjs'
        ? extractCss('.html', renderHostSettingsHtml({ version: '1.3.0' }))
        : extractCss(target.absPath, raw);

    for (const rule of BANNED_CONTENT_PATTERNS) {
      assert.doesNotMatch(raw, rule.re, `${target.name} 不得包含禁用项: ${rule.label}`);
    }
    for (const rule of BANNED_CSS_PATTERNS) {
      assert.doesNotMatch(css, rule.re, `${target.name} CSS 不得包含禁用值: ${rule.label}`);
    }
    assert.ok(css.includes('html[data-theme="light"]'), `${target.name} 必须包含 html[data-theme="light"] 浅色令牌`);
    assert.match(css, /scrollbar-gutter\s*:\s*stable/, `${target.name} 必须声明 scrollbar-gutter: stable`);
    if (target.requireRawLight) {
      assert.ok(raw.includes('html[data-theme="light"]'), `${target.name} 源文件须自带浅色回退令牌`);
    }
    if (target.requireRawGutter) {
      assert.match(raw, /scrollbar-gutter\s*:\s*stable/, `${target.name} 源文件须声明 scrollbar-gutter: stable`);
    }
  }
});

test('全部 native-panel.json 声明 tcb-style-s19 与预期 Mood', () => {
  for (const target of MANIFEST_TARGETS) {
    if (!fs.existsSync(target.absPath)) continue;
    const manifest = JSON.parse(readNoBom(target.absPath));
    assert.equal(manifest.panel?.styleSpec, 'tcb-style-s19', `${target.name} styleSpec 须为 tcb-style-s19`);
    assert.equal(manifest.panel?.mood, target.mood, `${target.name} mood 须为 ${target.mood}`);
  }
});
