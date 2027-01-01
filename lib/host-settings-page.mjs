import { buildTcbPanelStylesheet, buildMcpThemeVariables, MOOD_PALETTES, resolvePanelMood, PANEL_STYLE_SPEC_VERSION } from './panel-style-spec.mjs';
import { PLUGIN_ID, PLUGIN_VERSION } from './panel-registry.mjs';

export const HOST_SETTINGS_PANEL_ID = '__host_settings__';
export const HOST_SETTINGS_TITLE = '原生管理器';
export const HOST_SETTINGS_SECTION_TITLE = '原生管理器';

const SETTINGS_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="#93c5fd" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'
  + '<line x1="2.5" y1="4.5" x2="13.5" y2="4.5"/>'
  + '<circle cx="5.5" cy="4.5" r="1.6" fill="#0b0f17" stroke="#93c5fd" stroke-width="1.75"/>'
  + '<line x1="2.5" y1="8" x2="13.5" y2="8"/>'
  + '<circle cx="10.5" cy="8" r="1.6" fill="#0b0f17" stroke="#93c5fd" stroke-width="1.75"/>'
  + '<line x1="2.5" y1="11.5" x2="13.5" y2="11.5"/>'
  + '<circle cx="6.5" cy="11.5" r="1.6" fill="#0b0f17" stroke="#93c5fd" stroke-width="1.75"/>'
  + '</svg>';

const GEAR_ICON_SVG =
  '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<circle cx="8" cy="8" r="2.2"/>'
  + '<path d="M13.2 9.9a1.2 1.2 0 0 0 .24 1.32l.04.04a1.45 1.45 0 1 1-2.05 2.05l-.04-.04a1.2 1.2 0 0 0-1.32-.24 1.2 1.2 0 0 0-.73 1.1v.12a1.45 1.45 0 1 1-2.9 0v-.06a1.2 1.2 0 0 0-.78-1.1 1.2 1.2 0 0 0-1.32.24l-.04.04a1.45 1.45 0 1 1-2.05-2.05l.04-.04a1.2 1.2 0 0 0 .24-1.32 1.2 1.2 0 0 0-1.1-.73h-.12a1.45 1.45 0 1 1 0-2.9h.06a1.2 1.2 0 0 0 1.1-.78 1.2 1.2 0 0 0-.24-1.32l-.04-.04a1.45 1.45 0 1 1 2.05-2.05l.04.04a1.2 1.2 0 0 0 1.32.24h.06a1.2 1.2 0 0 0 .72-1.1v-.12a1.45 1.45 0 1 1 2.9 0v.06a1.2 1.2 0 0 0 .73 1.1 1.2 1.2 0 0 0 1.32-.24l.04-.04a1.45 1.45 0 1 1 2.05 2.05l-.04.04a1.2 1.2 0 0 0-.24 1.32v.06a1.2 1.2 0 0 0 1.1.72h.12a1.45 1.45 0 1 1 0 2.9h-.06a1.2 1.2 0 0 0-1.1.73z"/>'
  + '</svg>';

const MOOD_RGB = Object.freeze({
  blue: '96,165,250',
  indigo: '74,130,255',
  emerald: '87,184,122',
  rose: '255,133,157',
  amber: '251,146,60',
  slate: '148,163,184',
});

export const HOST_SETTINGS_ICON_DATA_URI = 'data:image/svg+xml;base64,' + Buffer.from(SETTINGS_ICON_SVG, 'utf8').toString('base64');

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderHostSettingsHtml(options = {}) {
  const version = escapeHtml(options.version || PLUGIN_VERSION);
  const specVersion = escapeHtml(PANEL_STYLE_SPEC_VERSION);
  const baseCss = buildTcbPanelStylesheet(null, { panelId: HOST_SETTINGS_PANEL_ID, mood: 'blue' });
  const moodColors = {};
  const moodColorsLight = {};
  const moodMcpVarsDark = {};
  const moodMcpVarsLight = {};
  for (const [name, palette] of Object.entries(MOOD_PALETTES)) {
    moodColors[name] = palette.accentDark;
    moodColorsLight[name] = palette.accentLight;
    moodMcpVarsDark[name] = buildMcpThemeVariables('dark', name);
    moodMcpVarsLight[name] = buildMcpThemeVariables('light', name);
  }

  const pageCss = [
    '*,*::before,*::after{box-sizing:border-box;}',
    'html,body{margin:0;padding:0;height:100%;overflow:hidden;}',
    'body{display:flex;flex-direction:column;height:100vh;color:var(--text);font-size:13px;line-height:1.5;overflow:hidden;}',
    'body::before{display:none!important;}',
    '.hs-aurora{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden;contain:strict;}',
    '@keyframes hsOrbDrift0{0%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(7vw,5vh,0) scale(1.09)}100%{transform:translate3d(-4vw,3vh,0) scale(0.95)}}',
    '@keyframes hsOrbDrift1{0%{transform:translate3d(0,0,0) scale(1.03)}50%{transform:translate3d(-7vw,6vh,0) scale(0.94)}100%{transform:translate3d(3vw,-4vh,0) scale(1.08)}}',
    '@keyframes hsOrbDrift2{0%{transform:translate3d(0,0,0) scale(0.96)}50%{transform:translate3d(5vw,-6vh,0) scale(1.08)}100%{transform:translate3d(-6vw,-2vh,0) scale(0.96)}}',
    '@keyframes hsOrbDrift3{0%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(-5vw,-5vh,0) scale(1.07)}100%{transform:translate3d(6vw,4vh,0) scale(0.94)}}',
    '.hs-orb{position:absolute;border-radius:50%;pointer-events:none;opacity:0.78;will-change:transform,opacity;transition:opacity calc(500ms * var(--motion-scale,1)) var(--ease-fluid);}',
    '.hs-orb.is-focused{opacity:1;}',
    '.hs-orb.is-dimmed{opacity:0.42;}',
    '.hs-topbar{position:sticky;top:0;z-index:10;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 20px;min-height:56px;flex:0 0 auto;}',
    'html[data-embed="settings"] .hs-topbar{padding-right:56px;}',
    '.hs-title-group{display:flex;align-items:center;gap:10px;min-width:0;}',
    '.hs-logo{width:20px;height:20px;flex:0 0 20px;display:block;}',
    '.hs-title{margin:0;font-size:15px;font-weight:600;letter-spacing:-0.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
    '.hs-ver-badge{display:inline-flex;align-items:center;padding:2px 8px;font-size:11px;font-weight:550;color:var(--mood-accent);background:var(--mood-accent-soft);border:1px solid color-mix(in srgb,var(--mood-accent) 32%,transparent);}',
    '.hs-topbar-actions{display:flex;align-items:center;gap:8px;flex:0 0 auto;}',
    '.hs-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 12px;border:1px solid var(--glass-card-border);background:var(--input-bg);color:var(--text);font-size:12px;font-weight:550;cursor:pointer;white-space:nowrap;isolation:isolate;will-change:transform;box-shadow:inset 0 1px 0 rgba(255,255,255,0.12);}',
    '.hs-btn::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:1;background:linear-gradient(110deg,transparent 18%,rgba(255,255,255,0.22) 50%,transparent 82%);transform:translateX(-140%);transition:transform 480ms var(--ease-out);}',
    '.hs-btn>*{position:relative;z-index:2;}',
    '.hs-btn.is-mag-ready{transition:background-color calc(140ms * var(--motion-scale,1)) var(--ease-out),border-color calc(160ms * var(--motion-scale,1)) var(--ease-out),box-shadow calc(180ms * var(--motion-scale,1)) var(--ease-out),color calc(140ms * var(--motion-scale,1)) var(--ease-out),filter calc(140ms * var(--motion-scale,1)) var(--ease-out);}',
    '.hs-btn.is-mag-ready:hover:not(:disabled),.hs-btn.is-mag-ready:active:not(:disabled){transform:none;}',
    '@media (hover:hover) and (pointer:fine){.hs-btn:hover:not(:disabled){border-color:color-mix(in srgb,var(--mood-accent) 48%,transparent);background:rgba(255,255,255,0.08);box-shadow:0 8px 22px rgba(0,0,0,0.44),inset 0 1px 0 rgba(255,255,255,0.24);}.hs-btn:hover:not(:disabled)::after{transform:translateX(140%);}.hs-btn-settings:hover:not(:disabled) svg{transform:rotate(55deg);}}',
    '.hs-btn-settings svg{transition:transform calc(320ms * var(--motion-scale,1)) var(--ease-spring);}',
    '@keyframes hsBtnRipple{from{opacity:0.34;transform:translate(-50%,-50%) scale(0.2)}to{opacity:0;transform:translate(-50%,-50%) scale(2.5)}}',
    '.hs-ripple{position:absolute;width:64px;height:64px;border-radius:9999px;background:radial-gradient(circle,rgba(255,255,255,0.52),transparent 70%);pointer-events:none;z-index:0;animation:hsBtnRipple 440ms var(--ease-out) forwards;}',
    '.hs-btn:disabled{opacity:0.45;cursor:not-allowed;}',
    '.hs-btn-sm{height:26px;padding:0 9px;font-size:12px;gap:4px;}',
    '.hs-btn-settings.is-active{border-color:color-mix(in srgb,var(--mood-accent) 62%,transparent);background:var(--mood-accent-soft);color:var(--text);}',
    '.hs-btn-danger{color:#fca5a5;border-color:rgba(248,113,113,0.32);background:rgba(239,68,68,0.10);}',
    '.hs-btn-danger:hover:not(:disabled){border-color:rgba(248,113,113,0.58);background:rgba(239,68,68,0.18);color:#fecaca;}',
    '.hs-btn-danger.is-armed{border-color:rgba(248,113,113,0.85);background:rgba(239,68,68,0.28);color:#ffffff;}',
    '.hs-workspace{display:flex;justify-content:center;align-items:stretch;gap:0;width:100%;height:calc(100vh - 56px);padding:20px;overflow:hidden;flex:1 1 auto;min-height:0;transition:padding calc(300ms * var(--motion-scale,1)) var(--ease-drawer),gap calc(300ms * var(--motion-scale,1)) var(--ease-drawer);}',
    'body.is-split .hs-workspace{padding:14px 16px;gap:14px;}',
    '.hs-left-col{scrollbar-gutter:stable;display:flex;flex-direction:column;gap:14px;flex:0 1 820px;width:100%;max-width:820px;min-width:0;min-height:0;overflow-y:auto;padding-right:2px;padding-bottom:12px;}',
    'body.is-split .hs-left-col{flex:0 0 clamp(290px,34%,390px);max-width:390px;}',
    '@keyframes hsPluginSwap{from{opacity:0;transform:translate3d(14px,0,0) scale(0.96)}to{opacity:1;transform:translate3d(0,0,0) scale(1)}}',
    '.hs-right-col{display:flex;flex:0 0 0%;width:0;min-width:0;min-height:0;flex-direction:column;overflow:hidden;border:0 solid var(--glass-card-border);border-radius:12px;background:#0b0f17;box-shadow:var(--glass-card-shadow);opacity:0;pointer-events:none;transform:translate3d(28px,0,0) scale(0.96);transform-origin:right center;will-change:transform,opacity;transition:transform calc(320ms * var(--motion-scale,1)) var(--ease-drawer),opacity calc(220ms * var(--motion-scale,1)) var(--ease-out),flex-basis calc(320ms * var(--motion-scale,1)) var(--ease-drawer);}',
    'body.is-split .hs-right-col{flex:1 1 0%;width:auto;opacity:1;pointer-events:auto;border-width:1px;transform:translate3d(0,0,0) scale(1);}',
    '.hs-split-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;min-height:46px;flex:0 0 auto;}',
    '.hs-split-title-wrap{display:flex;align-items:center;gap:8px;min-width:0;}',
    '.hs-split-title{margin:0;font-size:13px;font-weight:600;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
    '.hs-split-tag{padding:1px 7px;font-size:11px;color:var(--mood-accent);background:var(--mood-accent-soft);border:1px solid color-mix(in srgb,var(--mood-accent) 30%,transparent);}',
    '.hs-split-actions{display:flex;align-items:center;gap:6px;flex:0 0 auto;}',
    '.hs-split-frame-wrap{position:relative;flex:1 1 auto;min-height:0;background:#0b0f17;}',
    '.hs-split-frame-wrap.is-swapping{animation:hsPluginSwap 260ms var(--ease-out) both;}',
    '.hs-split-loading{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;color:var(--muted);background:#0b0f17;pointer-events:none;}',
    '.hs-split-loading.is-hidden{display:none;}',
    '.hs-plugin-frame{position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#0b0f17;color-scheme:dark;}',
    '.hs-card{padding:16px 18px;display:flex;flex-direction:column;gap:14px;}',
    '.hs-card:nth-child(1){animation-delay:0ms;}',
    '.hs-card:nth-child(2){animation-delay:45ms;}',
    '.hs-card:nth-child(3){animation-delay:90ms;}',
    '.hs-card:nth-child(4){animation-delay:135ms;}',
    '.hs-input{height:30px;width:168px;max-width:48%;padding:0 10px;border:1px solid var(--input-border);background:var(--input-bg);color:var(--text);font-size:12px;outline:none;transition:border-color calc(150ms * var(--motion-scale,1)) var(--ease-out),box-shadow calc(150ms * var(--motion-scale,1)) var(--ease-out);}',
    '.hs-input:focus{border-color:var(--mood-accent);box-shadow:0 0 0 2px var(--mood-accent-soft);}',
    '.hs-ar-status{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums;}',
    '.hs-card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;}',
    '.hs-card-title{margin:0;font-size:13px;font-weight:600;color:var(--text);letter-spacing:0.01em;}',
    '.hs-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:2px 0;}',
    '.hs-row-label{font-size:13px;font-weight:550;color:var(--text);}',
    '.hs-row-meta{display:flex;align-items:center;gap:10px;min-width:0;flex:1;}',
    '.hs-action-bar{display:flex;flex-wrap:wrap;gap:8px;padding-top:12px;border-top:1px solid var(--glass-card-border);}',
    '.hs-switch{position:relative;display:inline-flex;align-items:center;width:40px;height:22px;flex:0 0 40px;cursor:pointer;}',
    '.hs-switch input{position:absolute;opacity:0;width:0;height:0;pointer-events:none;}',
    '.hs-switch-track{position:relative;display:block;width:40px;height:22px;border-radius:9999px;background:rgba(148,163,184,0.24);border:1px solid rgba(255,255,255,0.12);transition:background-color calc(160ms * var(--motion-scale,1)) var(--ease-out),border-color calc(160ms * var(--motion-scale,1)) var(--ease-out);}',
    '.hs-switch-thumb{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:9999px;background:#e6edf3;box-shadow:0 1px 4px rgba(0,0,0,0.45);transition:transform calc(220ms * var(--motion-scale,1)) var(--ease-spring),background-color calc(160ms * var(--motion-scale,1)) var(--ease-out);}',
    '.hs-switch input:checked + .hs-switch-track{background:var(--mood-accent);border-color:color-mix(in srgb,var(--mood-accent) 70%,#ffffff);}',
    '.hs-switch input:checked + .hs-switch-track .hs-switch-thumb{transform:translateX(18px);background:#ffffff;}',
    '.hs-switch input:focus-visible + .hs-switch-track{box-shadow:0 0 0 2px var(--mood-accent-soft);}',
    '.hs-switch input:disabled + .hs-switch-track{opacity:0.48;cursor:not-allowed;}',
    '.hs-panel-list{display:flex;flex-direction:column;gap:2px;}',
    '.hs-panel-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 6px;border-top:1px solid var(--glass-card-border);border-radius:0;transition:background-color calc(150ms * var(--motion-scale,1)) var(--ease-out),box-shadow calc(150ms * var(--motion-scale,1)) var(--ease-out);}',
    '.hs-panel-row:first-child{border-top:0;}',
    '.hs-panel-row.is-selected{background:var(--mood-accent-soft);box-shadow:inset 2.5px 0 0 var(--mood-accent);border-top-color:transparent;}',
    '.hs-dot{width:9px;height:9px;border-radius:9999px;flex:0 0 9px;box-shadow:0 0 8px currentColor;}',
    '.hs-panel-text{display:flex;align-items:baseline;gap:7px;min-width:0;overflow:hidden;}',
    '.hs-row-stack{display:flex;flex-direction:column;gap:2px;min-width:0;overflow:hidden;}',
    '.hs-row-sub{font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.35;}',
    '.hs-panel-title{font-size:13px;font-weight:550;color:var(--text);white-space:nowrap;flex:0 0 auto;}',
    '.hs-panel-id{font-size:11px;color:var(--muted);font-family:var(--font-mono);white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis;}',
    'body.is-split .hs-panel-id{display:none;}',
    '.hs-panel-right{display:flex;align-items:center;gap:8px;flex:0 0 auto;}',
    '.hs-status-badge{display:inline-flex;align-items:center;padding:2px 8px;border-radius:9999px;font-size:11px;font-weight:550;border:1px solid transparent;white-space:nowrap;}',
    '.hs-status-ready{color:#4ade80;background:rgba(63,185,80,0.13);border-color:rgba(63,185,80,0.28);}',
    '.hs-status-warming{color:#fbbf24;background:rgba(245,158,11,0.13);border-color:rgba(245,158,11,0.28);}',
    '.hs-status-error{color:#f87171;background:rgba(248,81,73,0.13);border-color:rgba(248,81,73,0.30);}',
    '.hs-status-off{color:var(--muted);background:rgba(148,163,184,0.10);border-color:rgba(148,163,184,0.20);}',
    '.hs-empty{padding:12px 0;color:var(--muted);font-size:13px;}',
    '.hs-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;}',
    'body.is-split .hs-stats{grid-template-columns:repeat(3,minmax(0,1fr));}',
    '@media (max-width:720px){body.is-split .hs-workspace{flex-direction:column;}body.is-split .hs-left-col{flex:0 0 42%;max-width:none;}.hs-right-col{transform:translate3d(0,20px,0) scale(0.96);transform-origin:center bottom;}}',
    '@media (max-width:640px){.hs-stats{grid-template-columns:repeat(2,minmax(0,1fr));}}',
    '.hs-stat-box{padding:10px 12px;border-radius:9px;background:var(--input-bg);border:1px solid var(--input-border);display:flex;flex-direction:column;gap:2px;min-width:0;}',
    '.hs-stat-key{font-size:11px;color:var(--muted);}',
    '.hs-stat-val{font-size:13px;font-weight:600;color:var(--text);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
    '.hs-toast{position:fixed;right:18px;bottom:18px;z-index:30;max-width:320px;padding:8px 13px;font-size:12px;color:var(--text);pointer-events:none;opacity:0;transform:translateY(6px);transition:opacity calc(180ms * var(--motion-scale,1)) var(--ease-out),transform calc(180ms * var(--motion-scale,1)) var(--ease-out);}',
    '.hs-toast.is-visible{opacity:1;transform:translateY(0);}',
    '.hs-toast.is-error{border-color:rgba(248,113,113,0.48);color:#fecaca;}',
    'html[data-motion="subtle"] .hs-orb{animation:none!important;}',
    'html[data-motion="off"] .hs-orb,html[data-motion="off"] .hs-ripple,html[data-motion="off"] .hs-split-frame-wrap.is-swapping{animation:none!important;}',
    'html[data-motion="off"] .hs-btn::after{display:none!important;}',
    'html[data-motion="off"] .hs-workspace,html[data-motion="off"] .hs-right-col,html[data-motion="off"] .hs-btn-settings svg,html[data-motion="off"] .hs-switch-track,html[data-motion="off"] .hs-switch-thumb,html[data-motion="off"] .hs-panel-row,html[data-motion="off"] .hs-toast,html[data-motion="off"] .hs-input{transition:none!important;}',
    'html[data-theme="light"] .hs-btn{box-shadow:inset 0 1px 0 rgba(255,255,255,0.85),0 1px 2px rgba(15,23,42,0.06);}',
    'html[data-theme="light"] .hs-btn::after{background:linear-gradient(110deg,transparent 18%,rgba(255,255,255,0.58) 50%,transparent 82%);}',
    '@media (hover:hover) and (pointer:fine){html[data-theme="light"] .hs-btn:hover:not(:disabled){background:rgba(15,23,42,0.05);box-shadow:0 8px 20px rgba(15,23,42,0.12),inset 0 1px 0 rgba(255,255,255,0.92);}}',
    'html[data-theme="light"] .hs-btn-danger{color:#be123c;border-color:rgba(190,18,60,0.28);background:rgba(225,29,72,0.08);}',
    'html[data-theme="light"] .hs-btn-danger:hover:not(:disabled){border-color:rgba(190,18,60,0.52);background:rgba(225,29,72,0.14);color:#9f1239;}',
    'html[data-theme="light"] .hs-btn-danger.is-armed{border-color:rgba(190,18,60,0.85);background:#e11d48;color:#ffffff;}',
    'html[data-theme="light"] .hs-right-col,html[data-theme="light"] .hs-split-frame-wrap,html[data-theme="light"] .hs-split-loading,html[data-theme="light"] .hs-plugin-frame{background:var(--x-bg);color-scheme:light;}',
    'html[data-theme="light"] .hs-switch-track{background:rgba(100,116,139,0.22);border-color:rgba(15,23,42,0.14);}',
    'html[data-theme="light"] .hs-switch-thumb{background:#ffffff;box-shadow:0 1px 3px rgba(15,23,42,0.22);}',
    'html[data-theme="light"] .hs-status-ready{color:#166534;background:rgba(22,163,74,0.12);border-color:rgba(22,163,74,0.28);}',
    'html[data-theme="light"] .hs-status-warming{color:#92400e;background:rgba(217,119,6,0.12);border-color:rgba(217,119,6,0.28);}',
    'html[data-theme="light"] .hs-status-error{color:#b91c1c;background:rgba(220,38,38,0.11);border-color:rgba(220,38,38,0.28);}',
    'html[data-theme="light"] .hs-toast.is-error{border-color:rgba(190,18,60,0.45);color:#9f1239;}',
    'html[data-theme="light"] .hs-orb{opacity:0.65;}',
    'html[data-theme="light"] .hs-orb.is-focused{opacity:0.9;}',
    'html[data-theme="light"] .hs-orb.is-dimmed{opacity:0.3;}',
    ':root{--motion-scale:1;--r-sm:4px;}',
    '.hs-card{animation:none!important;box-shadow:none!important;}',
    '.hs-card:hover{transform:none!important;box-shadow:none!important;border-color:var(--glass-card-border)!important;}',
    '.hs-card[data-focal="true"],.hs-card[data-focal="true"]:hover{border-color:color-mix(in srgb,var(--mood-accent) 42%,transparent)!important;box-shadow:0 4px 18px var(--mood-glow),inset 0 1px 0 var(--mood-rim)!important;}',
    '.hs-btn::after{display:none!important;}',
    '.hs-btn{box-shadow:none!important;isolation:auto;will-change:auto;}',
    '.hs-btn:hover:not(:disabled){transform:none!important;filter:none!important;box-shadow:none!important;background-color:rgba(148,163,184,0.12)!important;border-color:color-mix(in srgb,var(--mood-accent) 36%,transparent)!important;}',
    '.hs-btn:active:not(:disabled){transform:none!important;}',
    '.hs-btn.dsnp-btn-primary{background:var(--mood-btn-bg)!important;color:#ffffff!important;border-color:transparent!important;font-weight:600;box-shadow:none!important;}',
    '.hs-btn.dsnp-btn-primary:hover:not(:disabled){background:var(--mood-btn-bg)!important;color:#ffffff!important;border-color:transparent!important;filter:none!important;box-shadow:none!important;transform:none!important;}',
    '.hs-btn-danger,.hs-btn-danger:hover:not(:disabled){box-shadow:none!important;transform:none!important;filter:none!important;}',
    '.hs-panel-list{gap:0;}',
    '.hs-panel-row{box-shadow:none;}',
    '.hs-panel-row:hover{background-color:rgba(148,163,184,0.06);}',
    '.hs-panel-row.is-selected{box-shadow:inset 2px 0 0 var(--mood-accent)!important;}',
    '.hs-panel-row.hs-update-self{background:var(--mood-accent-soft);box-shadow:inset 2.5px 0 0 var(--mood-accent)!important;border-radius:8px;padding-left:10px;padding-right:8px;}',
    '.hs-panel-row.hs-update-self:hover{background:var(--mood-accent-soft);}',
    '.hs-panel-row.hs-update-self .hs-panel-title{color:var(--mood-accent);font-weight:600;}',
  ].join('');

  const clientScript = `
(function () {
  var params = new URLSearchParams(window.location.search);
  var TOKEN = params.get('token') || '';
  var EMBED = params.get('embed') || '';
  if (EMBED === 'settings') document.documentElement.setAttribute('data-embed', 'settings');
  var INITIAL_THEME = params.get('theme') === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = INITIAL_THEME;
  var MOOD_COLORS = ${JSON.stringify(moodColors)};
  var MOOD_COLORS_LIGHT = ${JSON.stringify(moodColorsLight)};
  var MOOD_RGB = ${JSON.stringify(MOOD_RGB)};
  var MOOD_MCP_VARS_DARK = ${JSON.stringify(moodMcpVarsDark)};
  var MOOD_MCP_VARS_LIGHT = ${JSON.stringify(moodMcpVarsLight)};
  var SPEC_VERSION = ${JSON.stringify(specVersion)};
  var HOST_INFO = ${JSON.stringify({ name: PLUGIN_ID, version: options.version || PLUGIN_VERSION, title: '原生管理器' })};
  var HOST_VERSION = ${JSON.stringify(options.version || PLUGIN_VERSION)};
  var GEAR_SVG = ${JSON.stringify(GEAR_ICON_SVG)};
  var ORB_SLOTS = [
    { top: '-14%', left: '-6%', size: '48vw', dur: '19s', anim: 'hsOrbDrift0' },
    { top: '-10%', right: '-8%', size: '46vw', dur: '24s', anim: 'hsOrbDrift1' },
    { bottom: '-18%', left: '16%', size: '50vw', dur: '28s', anim: 'hsOrbDrift2' },
    { bottom: '-16%', right: '-6%', size: '44vw', dur: '22s', anim: 'hsOrbDrift3' },
    { top: '28%', left: '34%', size: '46vw', dur: '26s', anim: 'hsOrbDrift1' },
    { top: '34%', right: '18%', size: '52vw', dur: '21s', anim: 'hsOrbDrift2' },
  ];
  var state = {
    theme: INITIAL_THEME,
    config: { titlebarReload: true, autoResumeOnWeeklyReset: true, autoResumePrompt: '继续', enabled: {} },
    autoResume: null,
    panels: [],
    selectedPanelId: null,
    bridgeInitialized: false,
    busy: false,
    appArmed: false,
    appArmTimer: null,
    toastTimer: null,
    closeClearTimer: null,
    leftFlipTimer: null,
  };

  function moodColorFor(mood) {
    var map = state.theme === 'light' ? MOOD_COLORS_LIGHT : MOOD_COLORS;
    return map[mood] || map.blue;
  }

  function moodMcpVarsFor(mood) {
    var map = state.theme === 'light' ? MOOD_MCP_VARS_LIGHT : MOOD_MCP_VARS_DARK;
    return map[mood] || map.blue;
  }

  function applyHostTheme(nextTheme) {
    var t = nextTheme === 'light' ? 'light' : 'dark';
    state.theme = t;
    document.documentElement.dataset.theme = t;
    if (state.selectedPanelId) {
      var activePanel = findPanel(state.selectedPanelId);
      var mood = (activePanel && MOOD_COLORS[activePanel.mood]) ? activePanel.mood : 'blue';
      var color = moodColorFor(mood);
      if (splitDotEl) { splitDotEl.style.backgroundColor = color; splitDotEl.style.color = color; }
      postToPlugin({
        jsonrpc: '2.0',
        method: 'ui/notifications/host-context-changed',
        params: { theme: t, styles: { variables: moodMcpVarsFor(mood) } },
      });
    }
    var dots = panelListEl ? panelListEl.querySelectorAll('.hs-dot') : [];
    for (var i = 0; i < dots.length; i += 1) {
      var row = dots[i].closest('.hs-panel-row');
      var pid = row && row.getAttribute('data-panel-id');
      var p = pid ? findPanel(pid) : null;
      if (p) {
        var c = moodColorFor(p.mood || 'blue');
        dots[i].style.backgroundColor = c;
        dots[i].style.color = c;
      }
    }
  }

  var auroraEl = document.getElementById('hs-aurora');
  var leftColEl = document.getElementById('hs-left-col');
  var splitFrameWrapEl = document.getElementById('hs-split-frame-wrap');
  var reloadToggle = document.getElementById('toggle-titlebar-reload');
  var autoResumeToggle = document.getElementById('toggle-auto-resume');
  var autoResumePromptInput = document.getElementById('input-auto-resume-prompt');
  var autoResumeStatusEl = document.getElementById('auto-resume-status');
  var btnAutoResumeCheck = document.getElementById('btn-auto-resume-check');
  var panelListEl = document.getElementById('panel-list');
  var updateListEl = document.getElementById('update-list');
  var updateMetaEl = document.getElementById('update-meta');
  var btnCheckUpdates = document.getElementById('btn-check-updates');
  var dshUpstreamListEl = document.getElementById('dsh-upstream-list');
  var dshUpstreamMetaEl = document.getElementById('dsh-upstream-meta');
  var btnCheckDshUpstream = document.getElementById('btn-check-dsh-upstream');
  var statVersionEl = document.getElementById('stat-version');
  var statCountEl = document.getElementById('stat-count');
  var statOriginEl = document.getElementById('stat-origin');
  var btnRescan = document.getElementById('btn-rescan');
  var btnReloadPlugins = document.getElementById('btn-reload-plugins');
  var btnReloadPage = document.getElementById('btn-reload-page');
  var btnReloadApp = document.getElementById('btn-reload-app');
  var splitDotEl = document.getElementById('hs-split-dot');
  var splitTitleEl = document.getElementById('hs-split-title');
  var splitLoadingEl = document.getElementById('hs-split-loading');
  var pluginFrame = document.getElementById('hs-plugin-frame');
  var btnSplitRefresh = document.getElementById('btn-split-refresh');
  var btnSplitClose = document.getElementById('btn-split-close');
  var toastEl = document.getElementById('hs-toast');

  function apiUrl(pathname) {
    return pathname + '?token=' + encodeURIComponent(TOKEN);
  }

  function showToast(msg, isError) {
    if (!msg) return;
    if (state.toastTimer) { clearTimeout(state.toastTimer); state.toastTimer = null; }
    toastEl.textContent = String(msg);
    toastEl.classList.toggle('is-error', Boolean(isError));
    toastEl.classList.add('is-visible');
    state.toastTimer = setTimeout(function () {
      toastEl.classList.remove('is-visible');
      state.toastTimer = null;
    }, 2600);
  }

  async function requestJson(pathname, options) {
    var opts = options || {};
    var res = await fetch(apiUrl(pathname), opts);
    var data = null;
    try { data = await res.json(); } catch (_) { data = null; }
    if (!res.ok || (data && data.ok === false)) {
      var errMsg = (data && (data.message || data.error)) || ('HTTP ' + res.status);
      throw new Error(errMsg);
    }
    return data || {};
  }

  function statusMeta(panel) {
    if (!panel.enabled) return { text: '已停用', cls: 'hs-status-off' };
    var phase = String(panel.phase || '');
    if (phase === 'ready' || phase === 'connected' || phase === 'active') return { text: '就绪', cls: 'hs-status-ready' };
    if (phase === 'starting' || phase === 'warming' || phase === 'connecting') return { text: '预热中', cls: 'hs-status-warming' };
    if (phase === 'error' || phase === 'failed' || phase === 'crashed') return { text: '异常', cls: 'hs-status-error' };
    return { text: '已启用', cls: 'hs-status-ready' };
  }

  function syncAuroraFocus() {
    if (!auroraEl) return;
    var orbs = auroraEl.querySelectorAll('.hs-orb');
    for (var i = 0; i < orbs.length; i += 1) {
      var pid = orbs[i].getAttribute('data-orb-panel');
      var hasSel = Boolean(state.selectedPanelId);
      orbs[i].classList.toggle('is-focused', hasSel && pid === state.selectedPanelId);
      orbs[i].classList.toggle('is-dimmed', hasSel && pid !== state.selectedPanelId);
    }
  }

  function renderPluginAurora() {
    if (!auroraEl) return;
    while (auroraEl.firstChild) auroraEl.removeChild(auroraEl.firstChild);
    var enabledList = state.panels.filter(function (p) { return Boolean(p.enabled); });
    var source = enabledList.length ? enabledList : (state.panels.length ? state.panels : [
      { id: '_blue', mood: 'blue' },
      { id: '_indigo', mood: 'indigo' },
    ]);
    source.slice(0, ORB_SLOTS.length).forEach(function (panel, idx) {
      var slot = ORB_SLOTS[idx % ORB_SLOTS.length];
      var rgb = MOOD_RGB[panel.mood] || MOOD_RGB.blue;
      var orb = document.createElement('span');
      orb.className = 'hs-orb';
      orb.setAttribute('data-orb-panel', panel.id);
      orb.setAttribute('data-orb-mood', panel.mood || 'blue');
      orb.style.width = slot.size;
      orb.style.height = slot.size;
      orb.style.maxWidth = '540px';
      orb.style.maxHeight = '540px';
      if (slot.top) orb.style.top = slot.top;
      if (slot.bottom) orb.style.bottom = slot.bottom;
      if (slot.left) orb.style.left = slot.left;
      if (slot.right) orb.style.right = slot.right;
      orb.style.background = 'radial-gradient(circle, rgba(' + rgb + ', 0.115) 0%, rgba(' + rgb + ', 0.036) 42%, transparent 70%)';
      orb.style.animation = slot.anim + ' ' + slot.dur + ' cubic-bezier(0.77,0,0.175,1) infinite alternate';
      auroraEl.appendChild(orb);
    });
    syncAuroraFocus();
  }

  function renderStats() {
    var total = state.panels.length;
    var enabledCount = state.panels.filter(function (p) { return Boolean(p.enabled); }).length;
    statVersionEl.textContent = 'v' + HOST_VERSION;
    statCountEl.textContent = enabledCount + ' / ' + total;
    statOriginEl.textContent = window.location.host || '127.0.0.1';
  }

  function findPanel(panelId) {
    for (var i = 0; i < state.panels.length; i += 1) {
      if (state.panels[i].id === panelId) return state.panels[i];
    }
    return null;
  }

  function syncSelectionVisuals() {
    var rows = panelListEl.querySelectorAll('.hs-panel-row');
    for (var i = 0; i < rows.length; i += 1) {
      var pid = rows[i].getAttribute('data-panel-id');
      var selected = Boolean(state.selectedPanelId && pid === state.selectedPanelId);
      rows[i].classList.toggle('is-selected', selected);
      var btn = rows[i].querySelector('[data-panel-settings]');
      if (btn) {
        btn.classList.toggle('is-active', selected);
        btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      }
    }
    syncAuroraFocus();
  }

  function isReducedMotion() {
    var mode = document.documentElement.getAttribute('data-motion') || 'full';
    return mode === 'off';
  }

  function motionScale() {
    try {
      var value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--motion-scale'));
      return value > 0 ? value : 1;
    } catch {
      return 1;
    }
  }

  function animateLeftFlip(mutateFn) {
    if (!leftColEl || isReducedMotion() || typeof leftColEl.getBoundingClientRect !== 'function') {
      mutateFn();
      return;
    }
    if (state.leftFlipTimer) { clearTimeout(state.leftFlipTimer); state.leftFlipTimer = null; }
    var before = leftColEl.getBoundingClientRect();
    mutateFn();
    var after = leftColEl.getBoundingClientRect();
    var dx = Math.round(before.left - after.left);
    if (!dx) return;
    leftColEl.style.transition = 'none';
    leftColEl.style.transform = 'translate3d(' + dx + 'px,0,0)';
    requestAnimationFrame(function () {
      if (!leftColEl) return;
      var flipMs = Math.round(320 * motionScale());
      leftColEl.style.transition = 'transform ' + flipMs + 'ms cubic-bezier(0.32,0.72,0,1)';
      leftColEl.style.transform = 'translate3d(0,0,0)';
      state.leftFlipTimer = setTimeout(function () {
        state.leftFlipTimer = null;
        if (!leftColEl) return;
        leftColEl.style.transition = '';
        leftColEl.style.transform = '';
      }, flipMs + 20);
    });
  }

  function triggerSwapAnim() {
    if (!splitFrameWrapEl || isReducedMotion()) return;
    splitFrameWrapEl.classList.remove('is-swapping');
    void splitFrameWrapEl.offsetWidth;
    splitFrameWrapEl.classList.add('is-swapping');
  }

  function closePluginSettings() {
    if (state.closeClearTimer) { clearTimeout(state.closeClearTimer); state.closeClearTimer = null; }
    state.selectedPanelId = null;
    state.bridgeInitialized = false;
    var wasSplit = document.body.classList.contains('is-split');
    if (wasSplit) {
      animateLeftFlip(function () { document.body.classList.remove('is-split'); });
    }
    document.documentElement.dataset.mood = 'blue';
    splitLoadingEl.classList.add('is-hidden');
    syncSelectionVisuals();
    state.closeClearTimer = setTimeout(function () {
      state.closeClearTimer = null;
      if (!state.selectedPanelId) pluginFrame.src = 'about:blank';
    }, isReducedMotion() ? 0 : Math.round(280 * motionScale()));
  }

  function openPluginSettings(panel) {
    if (!panel || !panel.enabled) return;
    if (state.closeClearTimer) { clearTimeout(state.closeClearTimer); state.closeClearTimer = null; }
    var mood = MOOD_COLORS[panel.mood] ? panel.mood : 'blue';
    var color = moodColorFor(mood);
    var wasSplit = document.body.classList.contains('is-split');
    state.selectedPanelId = panel.id;
    state.bridgeInitialized = false;
    document.documentElement.dataset.mood = mood;
    if (!wasSplit) {
      animateLeftFlip(function () { document.body.classList.add('is-split'); });
    }
    splitDotEl.style.backgroundColor = color;
    splitDotEl.style.color = color;
    splitTitleEl.textContent = panel.title || panel.id;
    splitLoadingEl.textContent = '正在加载 ' + (panel.title || panel.id) + ' 设置…';
    splitLoadingEl.classList.remove('is-hidden');
    triggerSwapAnim();
    pluginFrame.src = '/panel/' + encodeURIComponent(panel.id) + '?token=' + encodeURIComponent(TOKEN);
    syncSelectionVisuals();
  }

  function postToPlugin(message) {
    try {
      if (!pluginFrame.contentWindow) return;
      pluginFrame.contentWindow.postMessage(message, window.location.origin);
    } catch (_) {}
  }

  async function hydratePluginSnapshot(panelId) {
    try {
      var data = await requestJson('/api/panels/' + encodeURIComponent(panelId) + '/snapshot');
      if (state.selectedPanelId !== panelId || !data || !data.snapshot) return;
      postToPlugin({
        jsonrpc: '2.0',
        method: 'ui/notifications/tool-result',
        params: data.snapshot,
      });
    } catch (_) {}
  }

  async function handlePluginMessage(event) {
    if (event.data && typeof event.data === 'object' && event.data.type === 'dsnp/host-theme') {
      if (event.source === window.parent && (event.data.theme === 'light' || event.data.theme === 'dark')) {
        applyHostTheme(event.data.theme);
      }
      return;
    }
    if (event.origin !== window.location.origin) return;
    if (!pluginFrame.contentWindow || event.source !== pluginFrame.contentWindow) return;
    var panelId = state.selectedPanelId;
    if (!panelId) return;
    var msg = event.data;
    if (!msg || typeof msg !== 'object' || typeof msg.method !== 'string') return;
    var isReq = Object.prototype.hasOwnProperty.call(msg, 'id') && msg.id !== undefined && msg.id !== null;
    var method = msg.method;
    var reqParams = (msg.params && typeof msg.params === 'object') ? msg.params : {};

    if (!isReq) {
      if (method === 'ui/notifications/initialized') {
        state.bridgeInitialized = true;
        await hydratePluginSnapshot(panelId);
      }
      return;
    }

    var id = msg.id;
    if (method === 'ui/initialize') {
      var panel = findPanel(panelId);
      var mood = (panel && MOOD_MCP_VARS_DARK[panel.mood]) ? panel.mood : 'blue';
      state.bridgeInitialized = true;
      postToPlugin({
        jsonrpc: '2.0',
        id: id,
        result: {
          protocolVersion: (typeof reqParams.protocolVersion === 'string' && reqParams.protocolVersion) || '2026-01-26',
          hostInfo: HOST_INFO,
          hostCapabilities: { openLinks: {}, serverTools: { listChanged: false }, serverResources: { listChanged: false } },
          hostContext: {
            theme: state.theme,
            mood: mood,
            styleSpec: SPEC_VERSION,
            panelId: panelId,
            platform: 'desktop',
            displayMode: 'inline',
            availableDisplayModes: ['inline'],
            styles: { variables: moodMcpVarsFor(mood) },
          },
        },
      });
      return;
    }
    if (method === 'ping') {
      postToPlugin({ jsonrpc: '2.0', id: id, result: {} });
      return;
    }
    if (method === 'ui/open-link') {
      var url = String(reqParams.url || '');
      if (!/^https?:\\/\\//i.test(url)) {
        postToPlugin({ jsonrpc: '2.0', id: id, error: { code: -32602, message: 'Only http(s) links are permitted' } });
        return;
      }
      try { window.open(url, '_blank', 'noopener,noreferrer'); } catch (_) {}
      postToPlugin({ jsonrpc: '2.0', id: id, result: {} });
      return;
    }
    if (method === 'ui/request-display-mode') {
      postToPlugin({ jsonrpc: '2.0', id: id, result: { mode: 'inline' } });
      return;
    }
    if (method === 'ui/set-view-state' || method === 'ui/resource-teardown') {
      postToPlugin({ jsonrpc: '2.0', id: id, result: {} });
      return;
    }
    if (method === 'tools/call' || method === 'tools/list' || method === 'resources/read') {
      try {
        var bridgeRes = await requestJson('/api/bridge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ panelId: panelId, method: method, params: reqParams }),
        });
        postToPlugin({ jsonrpc: '2.0', id: id, result: bridgeRes.result });
      } catch (err) {
        var errText = String(err && err.message || err);
        if (method === 'tools/call') {
          postToPlugin({ jsonrpc: '2.0', id: id, result: { isError: true, content: [{ type: 'text', text: errText }] } });
        } else {
          postToPlugin({ jsonrpc: '2.0', id: id, error: { code: -32603, message: errText } });
        }
      }
      return;
    }
    postToPlugin({ jsonrpc: '2.0', id: id, error: { code: -32601, message: 'Method not found: ' + method } });
  }

  function renderPanels() {
    while (panelListEl.firstChild) panelListEl.removeChild(panelListEl.firstChild);
    if (!state.panels.length) {
      var empty = document.createElement('div');
      empty.className = 'hs-empty';
      empty.textContent = '暂未发现外部插件';
      panelListEl.appendChild(empty);
      renderStats();
      renderPluginAurora();
      return;
    }
    state.panels.forEach(function (panel) {
      var row = document.createElement('div');
      row.className = 'hs-panel-row';
      row.setAttribute('data-panel-id', panel.id);

      var left = document.createElement('div');
      left.className = 'hs-row-meta';
      var dot = document.createElement('span');
      dot.className = 'hs-dot';
      var color = moodColorFor(panel.mood || 'blue');
      dot.style.backgroundColor = color;
      dot.style.color = color;
      if (!panel.enabled) dot.style.opacity = '0.35';

      var textWrap = document.createElement('div');
      textWrap.className = 'hs-panel-text';
      var title = document.createElement('span');
      title.className = 'hs-panel-title';
      title.textContent = panel.title || panel.id;
      var pid = document.createElement('span');
      pid.className = 'hs-panel-id';
      pid.textContent = panel.id;
      textWrap.appendChild(title);
      textWrap.appendChild(pid);
      left.appendChild(dot);
      left.appendChild(textWrap);

      var right = document.createElement('div');
      right.className = 'hs-panel-right';
      var meta = statusMeta(panel);
      var badge = document.createElement('span');
      badge.className = 'dsnp-badge hs-status-badge ' + meta.cls;
      badge.textContent = meta.text;

      var settingsBtn = document.createElement('button');
      settingsBtn.type = 'button';
      settingsBtn.className = 'dsnp-btn hs-btn hs-btn-sm hs-btn-settings';
      settingsBtn.setAttribute('data-panel-settings', panel.id);
      settingsBtn.setAttribute('aria-label', '打开 ' + (panel.title || panel.id) + ' 设置');
      settingsBtn.setAttribute('aria-pressed', state.selectedPanelId === panel.id ? 'true' : 'false');
      settingsBtn.disabled = !panel.enabled;
      settingsBtn.innerHTML = GEAR_SVG + '<span>设置</span>';
      settingsBtn.addEventListener('click', function () { openPluginSettings(panel); });

      var sw = document.createElement('label');
      sw.className = 'hs-switch';
      sw.title = (panel.title || panel.id) + ' 开关';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = Boolean(panel.enabled);
      cb.setAttribute('data-panel-toggle', panel.id);
      cb.setAttribute('aria-label', '启用 ' + (panel.title || panel.id));
      cb.addEventListener('change', function () {
        updatePanelEnabled(panel.id, cb.checked, cb);
      });
      var track = document.createElement('span');
      track.className = 'hs-switch-track';
      var thumb = document.createElement('span');
      thumb.className = 'hs-switch-thumb';
      track.appendChild(thumb);
      sw.appendChild(cb);
      sw.appendChild(track);

      right.appendChild(badge);
      right.appendChild(settingsBtn);
      right.appendChild(sw);
      row.appendChild(left);
      row.appendChild(right);
      panelListEl.appendChild(row);
    });
    syncSelectionVisuals();
    renderStats();
    renderPluginAurora();
    refreshMagneticButtons();
  }

  function formatTimeShort(ms) {
    if (!ms || !Number.isFinite(Number(ms))) return '—';
    try {
      var d = new Date(Number(ms));
      var hh = String(d.getHours()).padStart(2, '0');
      var mm = String(d.getMinutes()).padStart(2, '0');
      return hh + ':' + mm;
    } catch (_) { return '—'; }
  }

  function renderAutoResumeStatus(summary) {
    state.autoResume = summary || null;
    if (!autoResumeStatusEl) return;
    if (!summary) {
      autoResumeStatusEl.textContent = '待续跑 —';
      return;
    }
    var pending = Number(summary.pendingCount) || 0;
    var eligible = Number(summary.eligibleCount) || 0;
    var lastAt = formatTimeShort(summary.lastEvaluationAtMs);
    autoResumeStatusEl.textContent = '待续跑 ' + pending + ' · 可续跑 ' + eligible + ' · 检测 ' + lastAt;
  }

  function updateStatusBadge(item) {
    if (item.status === 'updating') return { text: '更新中…', cls: 'hs-status-warming' };
    if (item.status === 'update_available') return { text: '可更新 v' + item.latestVersion, cls: 'hs-status-warming' };
    if (item.status === 'up_to_date') return { text: '已是最新', cls: 'hs-status-ready' };
    if (item.status === 'error') return { text: '检查失败', cls: 'hs-status-error' };
    if (item.status === 'unchecked') return { text: '待检查', cls: 'hs-status-off' };
    return { text: '待接入更新源', cls: 'hs-status-off' };
  }

  var PLUGIN_META_MAP = {
    'any2agy-manager': { title: 'Any2Agy 管理器', mood: 'blue' },
    'dsh2agy-native-panels': { title: '原生面板宿主', mood: 'blue' },
    'dsh2agy-xiaojiang': { title: '小江挂件', mood: 'blue' },
    'gpt2agy-tcbui': { title: 'TCBUI 渲染器', mood: 'rose' },
    'dsh2agy-prime-memory': { title: '记忆库', mood: 'emerald' },
    'dsh2agy-workbuddy-connect': { title: 'WorkBuddy 连接', mood: 'amber' },
    'dsh2agy-pilot': { title: 'Agy-DSH 通信', mood: 'indigo' },
    'agy-dsh-pilot': { title: 'Agy-DSH 通信', mood: 'indigo' },
  };
  var UPDATE_COOLDOWN_MS = 60000;
  var lastAutoUpdateCheckAt = 0;
  var autoUpdateInFlight = false;
  function resolvePluginMeta(id, fallback) {
    if (PLUGIN_META_MAP[id]) return PLUGIN_META_MAP[id];
    for (var i = 0; i < (state.panels || []).length; i += 1) {
      var pn = state.panels[i];
      if (pn && (pn.id === id || pn.pluginDirName === id)) return { title: pn.title || fallback || id, mood: pn.mood || 'blue' };
    }
    return { title: fallback || id, mood: 'slate' };
  }
  async function autoCheckUpdatesOnEnter() {
    var now = Date.now();
    if (autoUpdateInFlight || (now - lastAutoUpdateCheckAt) < UPDATE_COOLDOWN_MS) return;
    autoUpdateInFlight = true;
    lastAutoUpdateCheckAt = now;
    try {
      var res = await requestJson('/api/updates/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ force: false }) });
      if (res) renderUpdates(res);
    } catch (_) {} finally { autoUpdateInFlight = false; }
  }
  function renderUpdates(summary) {
    if (!updateListEl) return;
    while (updateListEl.firstChild) updateListEl.removeChild(updateListEl.firstChild);
    var items = (summary && Array.isArray(summary.plugins)) ? summary.plugins : [];
    if (updateMetaEl) {
      var checkedText = summary && summary.checkedAt ? ('上次检查 ' + formatTimeShort(summary.checkedAt)) : '尚未检查';
      var cnt = summary && typeof summary.updateCount === 'number' ? summary.updateCount : 0;
      updateMetaEl.textContent = cnt > 0 ? ('发现 ' + cnt + ' 个可用更新 · ' + checkedText) : ('GitHub 更新源 · ' + checkedText);
    }
    if (!items.length) {
      var empty = document.createElement('div');
      empty.className = 'hs-empty';
      empty.textContent = '未发现已安装的 *2agy-* 插件';
      updateListEl.appendChild(empty);
      return;
    }
    items.forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'hs-panel-row' + (item.isSelf ? ' hs-update-self' : '');
      row.setAttribute('data-update-plugin', item.id);

      var pMeta = resolvePluginMeta(item.id, item.title);
      var dotColor = moodColorFor(pMeta.mood || 'blue');
      var left = document.createElement('div');
      left.className = 'hs-row-meta';
      var dot = document.createElement('span');
      dot.className = 'hs-dot';
      dot.style.backgroundColor = dotColor;
      dot.style.color = dotColor;
      left.appendChild(dot);
      var textWrap = document.createElement('div');
      textWrap.className = 'hs-row-stack';
      var title = document.createElement('span');
      title.className = 'hs-panel-title';
      title.textContent = pMeta.title;
      var sub = document.createElement('span');
      sub.className = 'hs-row-sub mono';
      var srcLabel = (item.source && item.source.repo) ? item.source.repo : item.id;
      var verLine = 'v' + (item.currentVersion || '0.0.0') + ' · ' + srcLabel + (item.error ? (' · ' + item.error) : '');
      sub.textContent = verLine;
      sub.title = verLine;
      textWrap.appendChild(title);
      textWrap.appendChild(sub);
      left.appendChild(textWrap);

      var right = document.createElement('div');
      right.className = 'hs-panel-right';
      var meta = updateStatusBadge(item);
      var badge = document.createElement('span');
      badge.className = 'dsnp-badge hs-status-badge ' + meta.cls;
      badge.textContent = meta.text;
      right.appendChild(badge);

      if (item.source && item.source.provider === 'github') {
        var applyBtn = document.createElement('button');
        applyBtn.type = 'button';
        applyBtn.className = 'dsnp-btn hs-btn hs-btn-sm' + (item.hasUpdate ? ' dsnp-btn-primary' : '');
        applyBtn.setAttribute('data-update-apply', item.id);
        applyBtn.disabled = item.status === 'updating';
        applyBtn.innerHTML = '<span>' + (item.hasUpdate ? '更新' : '重装/同步') + '</span>';
        applyBtn.addEventListener('click', async function () {
          applyBtn.disabled = true;
          try {
            var res = await requestJson('/api/updates/apply', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ pluginId: item.id }),
            });
            showToast((res && res.message) || ('已更新 ' + item.id), false);
            if (!res || !res.selfUpdate) loadAll(false);
          } catch (err) {
            showToast('更新失败：' + (err && err.message || err), true);
            applyBtn.disabled = false;
          }
        });
        right.appendChild(applyBtn);
      }

      if (item.canRollback) {
        var rbBtn = document.createElement('button');
        rbBtn.type = 'button';
        rbBtn.className = 'dsnp-btn hs-btn hs-btn-sm';
        rbBtn.setAttribute('data-update-rollback', item.id);
        rbBtn.innerHTML = '<span>回滚</span>';
        rbBtn.addEventListener('click', async function () {
          rbBtn.disabled = true;
          try {
            var res = await requestJson('/api/updates/rollback', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ pluginId: item.id }),
            });
            showToast((res && res.message) || ('已回滚 ' + item.id), false);
            document.addEventListener('visibilitychange', function () { if (!document.hidden) autoCheckUpdatesOnEnter(); });
  loadAll(false);
          } catch (err) {
            showToast('回滚失败：' + (err && err.message || err), true);
            rbBtn.disabled = false;
          }
        });
        right.appendChild(rbBtn);
      }

      row.appendChild(left);
      row.appendChild(right);
      updateListEl.appendChild(row);
    });
    refreshMagneticButtons();
  }

  function dshPolicyBadge(item) {
    if (item.tier === 3 || item.policy === 'notify-only' || item.status === 'notify_only') {
      return { text: '需手动处理', cls: 'hs-status-warming' };
    }
    if (item.tier === 1 || item.policy === 'safe-auto') {
      return { text: '直接同步', cls: 'hs-status-ready' };
    }
    return { text: '编译同步', cls: 'hs-status-off' };
  }

  function renderDshUpstream(summary) {
    if (!dshUpstreamListEl) return;
    while (dshUpstreamListEl.firstChild) dshUpstreamListEl.removeChild(dshUpstreamListEl.firstChild);
    var items = (summary && Array.isArray(summary.plugins)) ? summary.plugins : [];
    if (dshUpstreamMetaEl) {
      var checkedText = summary && summary.checkedAt ? ('上次检查 ' + formatTimeShort(summary.checkedAt)) : '尚未检查';
      var cnt = summary && typeof summary.updateCount === 'number' ? summary.updateCount : 0;
      dshUpstreamMetaEl.textContent = cnt > 0 ? ('发现 ' + cnt + ' 个上游变更 · ' + checkedText) : (items.length + ' 个迁移插件 · ' + checkedText);
    }
    if (!items.length) {
      var empty = document.createElement('div');
      empty.className = 'hs-empty';
      empty.textContent = '暂无 DSH 上游映射项';
      dshUpstreamListEl.appendChild(empty);
      return;
    }
    items.forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'hs-panel-row';
      row.setAttribute('data-dsh-plugin', item.id);

      var pMeta = resolvePluginMeta(item.id, item.id);
      var dotColor = moodColorFor(pMeta.mood || 'blue');
      var left = document.createElement('div');
      left.className = 'hs-row-meta';
      var dot = document.createElement('span');
      dot.className = 'hs-dot';
      dot.style.backgroundColor = dotColor;
      dot.style.color = dotColor;
      left.appendChild(dot);
      var textWrap = document.createElement('div');
      textWrap.className = 'hs-row-stack';
      var title = document.createElement('span');
      title.className = 'hs-panel-title';
      title.textContent = pMeta.title;
      var sub = document.createElement('span');
      sub.className = 'hs-row-sub mono';
      var agyVer = item.agyVersion ? ('v' + item.agyVersion) : '未安装';
      var dshVer = item.dshUpstreamVersion ? ('v' + item.dshUpstreamVersion) : '待检查';
      var subText = 'AGY ' + agyVer + ' ↔ DSH ' + dshVer + (item.reason ? (' · ' + item.reason) : '');
      sub.textContent = subText;
      sub.title = subText;
      textWrap.appendChild(title);
      textWrap.appendChild(sub);
      left.appendChild(textWrap);

      var right = document.createElement('div');
      right.className = 'hs-panel-right';
      var meta = dshPolicyBadge(item);
      var badge = document.createElement('span');
      badge.className = 'dsnp-badge hs-status-badge ' + meta.cls;
      badge.textContent = meta.text;
      right.appendChild(badge);

      var syncBtn = document.createElement('button');
      syncBtn.type = 'button';
      syncBtn.className = 'dsnp-btn hs-btn hs-btn-sm' + (item.hasUpdate && item.tier !== 3 ? ' dsnp-btn-primary' : '');
      syncBtn.setAttribute('data-dsh-sync', item.id);
      syncBtn.disabled = item.tier === 3 || item.status === 'notify_only' || !item.installed;
      syncBtn.innerHTML = '<span>同步</span>';
      syncBtn.addEventListener('click', async function () {
        syncBtn.disabled = true;
        try {
          var res = await requestJson('/api/dsh-upstream/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pluginId: item.id }),
          });
          showToast((res && res.message) || ('已同步 ' + item.id), false);
          loadAll(false);
        } catch (err) {
          showToast('同步失败：' + (err && err.message || err), true);
          syncBtn.disabled = false;
        }
      });
      right.appendChild(syncBtn);

      if (item.canRollback) {
        var rbBtn = document.createElement('button');
        rbBtn.type = 'button';
        rbBtn.className = 'dsnp-btn hs-btn hs-btn-sm';
        rbBtn.setAttribute('data-dsh-rollback', item.id);
        rbBtn.innerHTML = '<span>回滚</span>';
        rbBtn.addEventListener('click', async function () {
          rbBtn.disabled = true;
          try {
            var res = await requestJson('/api/dsh-upstream/rollback', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ pluginId: item.id }),
            });
            showToast((res && res.message) || ('已回滚 ' + item.id), false);
            loadAll(false);
          } catch (err) {
            showToast('回滚失败：' + (err && err.message || err), true);
            rbBtn.disabled = false;
          }
        });
        right.appendChild(rbBtn);
      }

      row.appendChild(left);
      row.appendChild(right);
      dshUpstreamListEl.appendChild(row);
    });
    refreshMagneticButtons();
  }

  async function loadAll(showFeedback) {
    try {
      var results = await Promise.all([
        requestJson('/api/config'),
        requestJson('/api/panels'),
        requestJson('/api/auto-resume').catch(function () { return null; }),
        requestJson('/api/updates/status').catch(function () { return null; }),
        requestJson('/api/dsh-upstream/status').catch(function () { return null; }),
      ]);
      state.config = (results[0] && results[0].config) || { titlebarReload: true, autoResumeOnWeeklyReset: true, autoResumePrompt: '继续', enabled: {} };
      state.panels = (results[1] && Array.isArray(results[1].panels)) ? results[1].panels : [];
      reloadToggle.checked = state.config.titlebarReload !== false;
      if (autoResumeToggle) autoResumeToggle.checked = state.config.autoResumeOnWeeklyReset !== false;
      if (autoResumePromptInput) autoResumePromptInput.value = state.config.autoResumePrompt || '继续';
      renderAutoResumeStatus(results[2]);
      renderUpdates(results[3]);
      renderDshUpstream(results[4]);
      if (state.selectedPanelId) {
        var activePanel = findPanel(state.selectedPanelId);
        if (!activePanel || !activePanel.enabled) closePluginSettings();
      }
      renderPanels();
      if (!showFeedback) autoCheckUpdatesOnEnter();
      if (showFeedback) showToast('已刷新宿主状态', false);
    } catch (err) {
      showToast('读取失败：' + (err && err.message || err), true);
    }
  }

  async function updatePanelEnabled(panelId, enabled, checkbox) {
    checkbox.disabled = true;
    try {
      var patch = { enabled: {} };
      patch.enabled[panelId] = Boolean(enabled);
      var res = await requestJson('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      state.config = res.config || state.config;
      if (!enabled && state.selectedPanelId === panelId) closePluginSettings();
      await loadAll(false);
      showToast((enabled ? '已启用 ' : '已停用 ') + panelId, false);
    } catch (err) {
      checkbox.checked = !enabled;
      showToast('保存失败：' + (err && err.message || err), true);
    } finally {
      checkbox.disabled = false;
    }
  }

  async function triggerReload(mode) {
    if (state.busy) return;
    state.busy = true;
    btnReloadPlugins.disabled = true;
    btnReloadPage.disabled = true;
    btnReloadApp.disabled = true;
    try {
      var res = await requestJson('/api/reload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: mode }),
      });
      showToast((res && res.message) || '操作已执行', false);
    } catch (err) {
      showToast('执行失败：' + (err && err.message || err), true);
    } finally {
      setTimeout(function () {
        state.busy = false;
        btnReloadPlugins.disabled = false;
        btnReloadPage.disabled = false;
        btnReloadApp.disabled = false;
      }, 600);
    }
  }

  // TCB MagneticButton 阻尼弹簧物理引擎（stiffness: 260, damping: 20, mass: 0.5，静置自动休眠）
  var SPRING_STIFFNESS = 260;
  var SPRING_DAMPING = 20;
  var SPRING_MASS = 0.5;
  var magEntries = typeof WeakMap === 'function' ? new WeakMap() : null;
  var magList = [];
  var magRaf = 0;
  var magLastTs = 0;
  var magEnabled = (function () {
    if (typeof window.matchMedia !== 'function') return false;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return false;
    if ((document.documentElement.getAttribute('data-motion') || 'full') === 'off') return false;
    return true;
  })();

  function getMagEntry(btn) {
    if (!magEntries) return null;
    var existing = magEntries.get(btn);
    if (existing) return existing;
    var compact = btn.classList && btn.classList.contains('hs-btn-sm');
    var entry = {
      el: btn,
      x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0,
      s: 1, vs: 0, ts: 1,
      pad: 0,
      factor: compact ? 0.14 : 0.18,
      max: compact ? 3 : 4,
      engaged: false,
      hovered: false,
      pressed: false,
    };
    magEntries.set(btn, entry);
    magList.push(entry);
    btn.classList.add('is-mag-ready');
    return entry;
  }

  function refreshMagneticButtons() {
    if (!magEnabled) return;
    magList = magList.filter(function (entry) { return entry.el && entry.el.isConnected; });
    var btns = document.querySelectorAll('.hs-btn');
    for (var i = 0; i < btns.length; i += 1) {
      getMagEntry(btns[i]);
    }
  }

  function ensureMagLoop() {
    if (!magEnabled || magRaf) return;
    magLastTs = performance.now ? performance.now() : Date.now();
    magRaf = requestAnimationFrame(stepMagSprings);
  }

  function stepSpring(val, vel, target, dt) {
    var force = (target - val) * SPRING_STIFFNESS - vel * SPRING_DAMPING;
    var nextVel = vel + (force / SPRING_MASS) * dt;
    var nextVal = val + nextVel * dt;
    return [nextVal, nextVel];
  }

  function stepMagSprings(ts) {
    magRaf = 0;
    var dt = Math.min(0.032, Math.max(0.004, ((ts - magLastTs) || 16) / 1000));
    magLastTs = ts;
    var active = false;
    for (var i = 0; i < magList.length; i += 1) {
      var e = magList[i];
      if (!e.el || !e.el.isConnected) continue;
      if (e.el.disabled) { e.tx = 0; e.ty = 0; e.ts = 1; e.hovered = false; e.pressed = false; }
      var nx = stepSpring(e.x, e.vx, e.tx, dt);
      var ny = stepSpring(e.y, e.vy, e.ty, dt);
      var ns = stepSpring(e.s, e.vs, e.ts, dt);
      e.x = nx[0]; e.vx = nx[1];
      e.y = ny[0]; e.vy = ny[1];
      e.s = ns[0]; e.vs = ns[1];
      var moving =
        Math.abs(e.tx - e.x) > 0.03 || Math.abs(e.vx) > 0.05 ||
        Math.abs(e.ty - e.y) > 0.03 || Math.abs(e.vy) > 0.05 ||
        Math.abs(e.ts - e.s) > 0.002 || Math.abs(e.vs) > 0.01;
      if (moving) {
        active = true;
        e.el.style.transform = 'translate3d(' + e.x.toFixed(2) + 'px,' + e.y.toFixed(2) + 'px,0) scale(' + e.s.toFixed(4) + ')';
      } else {
        e.x = e.tx; e.vx = 0; e.y = e.ty; e.vy = 0; e.s = e.ts; e.vs = 0;
        if (e.tx === 0 && e.ty === 0 && e.ts === 1) {
          e.el.style.transform = '';
        } else {
          e.el.style.transform = 'translate3d(' + e.x.toFixed(2) + 'px,' + e.y.toFixed(2) + 'px,0) scale(' + e.s.toFixed(4) + ')';
        }
      }
    }
    if (active) magRaf = requestAnimationFrame(stepMagSprings);
  }

  function spawnRipple(btn, ev) {
    if (!magEnabled || !btn || btn.disabled) return;
    var r = btn.getBoundingClientRect ? btn.getBoundingClientRect() : null;
    if (!r || r.width <= 0 || r.height <= 0) return;
    var dot = document.createElement('span');
    dot.className = 'hs-ripple';
    dot.style.left = (ev.clientX - r.left) + 'px';
    dot.style.top = (ev.clientY - r.top) + 'px';
    btn.appendChild(dot);
    var cleaned = false;
    var cleanup = function () { if (!cleaned) { cleaned = true; if (dot.parentNode) dot.parentNode.removeChild(dot); } };
    dot.addEventListener('animationend', cleanup, { once: true });
    setTimeout(cleanup, 520);
  }

  function bindMagneticListeners() {
    if (!magEnabled) return;
    window.addEventListener('pointermove', function (ev) {
      if (ev.pointerType && ev.pointerType !== 'mouse' && ev.pointerType !== 'pen') return;
      var woke = false;
      for (var i = 0; i < magList.length; i += 1) {
        var e = magList[i];
        if (!e.el || !e.el.isConnected || e.el.disabled) continue;
        var rect = e.el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        var sc = e.s || 1;
        var baseW = rect.width / sc;
        var baseH = rect.height / sc;
        var cx = rect.left + rect.width / 2 - e.x;
        var cy = rect.top + rect.height / 2 - e.y;
        var baseLeft = cx - baseW / 2;
        var baseRight = cx + baseW / 2;
        var baseTop = cy - baseH / 2;
        var baseBottom = cy + baseH / 2;
        var overSelf =
          ev.clientX >= baseLeft &&
          ev.clientX <= baseRight &&
          ev.clientY >= baseTop &&
          ev.clientY <= baseBottom;
        if (overSelf) {
          e.engaged = true;
          e.hovered = true;
          var dx = (ev.clientX - cx) * e.factor;
          var dy = (ev.clientY - cy) * e.factor;
          e.tx = Math.max(-e.max, Math.min(e.max, dx));
          e.ty = Math.max(-e.max, Math.min(e.max, dy));
          e.ts = e.pressed ? 0.96 : 1.015;
          woke = true;
        } else if (e.engaged) {
          e.engaged = false;
          e.hovered = false;
          e.pressed = false;
          e.tx = 0; e.ty = 0; e.ts = 1;
          woke = true;
        }
      }
      if (woke) ensureMagLoop();
    }, { passive: true });

    document.addEventListener('pointerdown', function (ev) {
      var target = ev.target && ev.target.closest ? ev.target.closest('.hs-btn') : null;
      if (!target || target.disabled) return;
      var entry = getMagEntry(target);
      if (entry) { entry.pressed = true; entry.ts = 0.93; ensureMagLoop(); }
      spawnRipple(target, ev);
    }, { passive: true });

    var releaseAll = function () {
      var woke = false;
      for (var i = 0; i < magList.length; i += 1) {
        var e = magList[i];
        if (e.pressed) {
          e.pressed = false;
          e.ts = e.hovered ? 1.03 : 1;
          woke = true;
        }
      }
      if (woke) ensureMagLoop();
    };
    window.addEventListener('pointerup', releaseAll, { passive: true });
    window.addEventListener('pointercancel', releaseAll, { passive: true });
    document.addEventListener('pointerleave', function () {
      var woke = false;
      for (var i = 0; i < magList.length; i += 1) {
        var e = magList[i];
        if (e.engaged || e.pressed || e.hovered) {
          e.engaged = false; e.pressed = false; e.hovered = false;
          e.tx = 0; e.ty = 0; e.ts = 1;
          woke = true;
        }
      }
      if (woke) ensureMagLoop();
    }, { passive: true });
  }

  pluginFrame.addEventListener('load', function () {
    if (state.selectedPanelId) {
      splitLoadingEl.classList.add('is-hidden');
      triggerSwapAnim();
    }
  });
  window.addEventListener('message', handlePluginMessage);

  btnSplitClose.addEventListener('click', function () { closePluginSettings(); });
  btnSplitRefresh.addEventListener('click', function () {
    var panel = state.selectedPanelId ? findPanel(state.selectedPanelId) : null;
    if (!panel) return;
    state.bridgeInitialized = false;
    splitLoadingEl.textContent = '正在刷新 ' + (panel.title || panel.id) + ' …';
    splitLoadingEl.classList.remove('is-hidden');
    pluginFrame.src = '/panel/' + encodeURIComponent(panel.id) + '?token=' + encodeURIComponent(TOKEN) + '&_r=' + Date.now();
  });

  reloadToggle.addEventListener('change', async function () {
    var nextVal = Boolean(reloadToggle.checked);
    reloadToggle.disabled = true;
    try {
      var res = await requestJson('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ titlebarReload: nextVal }),
      });
      state.config = res.config || state.config;
      reloadToggle.checked = state.config.titlebarReload !== false;
      showToast(nextVal ? '已显示右上角热重载按钮' : '已隐藏右上角热重载按钮', false);
    } catch (err) {
      reloadToggle.checked = !nextVal;
      showToast('保存失败：' + (err && err.message || err), true);
    } finally {
      reloadToggle.disabled = false;
    }
  });

  if (autoResumeToggle) {
    autoResumeToggle.addEventListener('change', async function () {
      var nextVal = Boolean(autoResumeToggle.checked);
      autoResumeToggle.disabled = true;
      try {
        var res = await requestJson('/api/config', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ autoResumeOnWeeklyReset: nextVal }),
        });
        state.config = res.config || state.config;
        autoResumeToggle.checked = state.config.autoResumeOnWeeklyReset !== false;
        showToast(nextVal ? '已开启周额度重置自动续跑' : '已关闭周额度重置自动续跑', false);
      } catch (err) {
        autoResumeToggle.checked = !nextVal;
        showToast('保存失败：' + (err && err.message || err), true);
      } finally {
        autoResumeToggle.disabled = false;
      }
    });
  }

  if (autoResumePromptInput) {
    var saveAutoResumePrompt = async function () {
      var nextPrompt = String(autoResumePromptInput.value || '').trim() || '继续';
      if (nextPrompt === (state.config.autoResumePrompt || '继续')) {
        autoResumePromptInput.value = nextPrompt;
        return;
      }
      try {
        var res = await requestJson('/api/config', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ autoResumePrompt: nextPrompt }),
        });
        state.config = res.config || state.config;
        autoResumePromptInput.value = state.config.autoResumePrompt || '继续';
        showToast('已更新续跑指令', false);
      } catch (err) {
        autoResumePromptInput.value = state.config.autoResumePrompt || '继续';
        showToast('保存失败：' + (err && err.message || err), true);
      }
    };
    autoResumePromptInput.addEventListener('blur', saveAutoResumePrompt);
    autoResumePromptInput.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); autoResumePromptInput.blur(); }
    });
  }

  if (btnAutoResumeCheck) {
    btnAutoResumeCheck.addEventListener('click', async function () {
      btnAutoResumeCheck.disabled = true;
      try {
        var res = await requestJson('/api/auto-resume/trigger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ forceScan: true, forceQuota: true }),
        });
        renderAutoResumeStatus(res.summary || null);
        if (res.resetTriggered) showToast('检测到周额度重置，已触发检查', false);
        else if (res.quotaOk === false) showToast('暂未获取到额度信息', false);
        else showToast('检测完成', false);
      } catch (err) {
        showToast('检测失败：' + (err && err.message || err), true);
      } finally {
        btnAutoResumeCheck.disabled = false;
      }
    });
  }

  if (btnCheckUpdates) {
    btnCheckUpdates.addEventListener('click', async function () {
      btnCheckUpdates.disabled = true;
      try {
        var res = await requestJson('/api/updates/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ force: true }),
        });
        renderUpdates(res);
        var cnt = res && typeof res.updateCount === 'number' ? res.updateCount : 0;
        showToast(cnt > 0 ? ('发现 ' + cnt + ' 个插件更新') : '已接入插件均已是最新', false);
      } catch (err) {
        showToast('检查更新失败：' + (err && err.message || err), true);
      } finally {
        btnCheckUpdates.disabled = false;
      }
    });
  }

  if (btnCheckDshUpstream) {
    btnCheckDshUpstream.addEventListener('click', async function () {
      btnCheckDshUpstream.disabled = true;
      try {
        var res = await requestJson('/api/dsh-upstream/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ persist: true }),
        });
        renderDshUpstream(res);
        var cnt = res && typeof res.updateCount === 'number' ? res.updateCount : 0;
        showToast(cnt > 0 ? ('检测到 ' + cnt + ' 个 DSH 上游变更') : 'DSH 上游均已对齐', false);
      } catch (err) {
        showToast('检查 DSH 上游失败：' + (err && err.message || err), true);
      } finally {
        btnCheckDshUpstream.disabled = false;
      }
    });
  }

  btnRescan.addEventListener('click', async function () {
    btnRescan.disabled = true;
    try {
      var res = await requestJson('/api/registry/rescan', { method: 'POST' });
      if (Array.isArray(res.panels)) state.panels = res.panels;
      if (state.selectedPanelId) {
        var cur = findPanel(state.selectedPanelId);
        if (!cur || !cur.enabled) closePluginSettings();
      }
      await loadAll(false);
      showToast('插件重扫并刷新完成', false);
    } catch (err) {
      showToast('重扫失败：' + (err && err.message || err), true);
    } finally {
      btnRescan.disabled = false;
    }
  });

  btnReloadPlugins.addEventListener('click', function () { triggerReload('plugins'); });
  btnReloadPage.addEventListener('click', function () { triggerReload('page'); });
  function setBtnLabel(btn, text) {
    var span = btn && btn.firstElementChild;
    if (span && span.tagName === 'SPAN') span.textContent = text;
    else if (btn) btn.textContent = text;
  }
  btnReloadApp.addEventListener('click', function () {
    if (!state.appArmed) {
      state.appArmed = true;
      btnReloadApp.classList.add('is-armed');
      setBtnLabel(btnReloadApp, '再次点击确认重启');
      if (state.appArmTimer) clearTimeout(state.appArmTimer);
      state.appArmTimer = setTimeout(function () {
        state.appArmed = false;
        btnReloadApp.classList.remove('is-armed');
        setBtnLabel(btnReloadApp, '重启 Antigravity');
        state.appArmTimer = null;
      }, 3500);
      return;
    }
    if (state.appArmTimer) { clearTimeout(state.appArmTimer); state.appArmTimer = null; }
    state.appArmed = false;
    btnReloadApp.classList.remove('is-armed');
    setBtnLabel(btnReloadApp, '重启 Antigravity');
    triggerReload('app');
  });

  renderStats();
  renderPluginAurora();
  refreshMagneticButtons();
  bindMagneticListeners();
  loadAll(false);
})();
`;

  return [
    '<!doctype html>',
    '<html lang="zh-CN" data-theme="dark" data-motion="full" data-mood="' + resolvePanelMood(HOST_SETTINGS_PANEL_ID, 'blue') + '">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>原生管理器</title>',
    '<style>' + baseCss + pageCss + '</style>',
    '</head>',
    '<body>',
    '<div id="hs-aurora" class="hs-aurora" aria-hidden="true"></div>',
    '<header class="dsnp-topbar hs-topbar">',
    '  <div class="hs-title-group">',
    '    <img class="hs-logo" src="' + HOST_SETTINGS_ICON_DATA_URI + '" alt="" aria-hidden="true">',
    '    <h1 class="hs-title">原生管理器</h1>',
    '    <span class="dsnp-badge hs-ver-badge">v' + version + '</span>',
    '  </div>',
    '  <div class="hs-topbar-actions">',
    '    <button type="button" id="btn-rescan" class="dsnp-btn hs-btn"><span>重扫并刷新</span></button>',
    '  </div>',
    '</header>',
    '<main class="hs-workspace">',
    '  <div id="hs-left-col" class="hs-left-col">',
    '    <section class="dsnp-card hs-card" aria-label="标题栏与重载">',
    '      <div class="hs-card-head"><h2 class="hs-card-title">标题栏与重载</h2></div>',
    '      <div class="hs-row">',
    '        <label class="hs-row-label" for="toggle-titlebar-reload">右上角热重载按钮</label>',
    '        <label class="hs-switch">',
    '          <input type="checkbox" id="toggle-titlebar-reload" checked>',
    '          <span class="hs-switch-track"><span class="hs-switch-thumb"></span></span>',
    '        </label>',
    '      </div>',
    '      <div class="hs-action-bar">',
    '        <button type="button" id="btn-reload-plugins" class="dsnp-btn dsnp-btn-primary hs-btn"><span>重载插件服务</span></button>',
    '        <button type="button" id="btn-reload-page" class="dsnp-btn hs-btn"><span>刷新当前界面</span></button>',
    '        <button type="button" id="btn-reload-app" class="dsnp-btn hs-btn hs-btn-danger"><span>重启 Antigravity</span></button>',
    '      </div>',
    '    </section>',
    '    <section class="dsnp-card hs-card" aria-label="神奇功能">',
    '      <div class="hs-card-head"><h2 class="hs-card-title">神奇功能</h2></div>',
    '      <div class="hs-row">',
    '        <label class="hs-row-label" for="toggle-auto-resume">周额度重置自动续跑</label>',
    '        <label class="hs-switch">',
    '          <input type="checkbox" id="toggle-auto-resume" checked>',
    '          <span class="hs-switch-track"><span class="hs-switch-thumb"></span></span>',
    '        </label>',
    '      </div>',
    '      <div class="hs-row">',
    '        <label class="hs-row-label" for="input-auto-resume-prompt">续跑指令</label>',
    '        <input type="text" id="input-auto-resume-prompt" class="dsnp-input hs-input" maxlength="200" placeholder="继续" value="继续">',
    '      </div>',
    '      <div class="hs-action-bar" style="align-items:center;justify-content:space-between;">',
    '        <span id="auto-resume-status" class="hs-ar-status">待续跑 —</span>',
    '        <button type="button" id="btn-auto-resume-check" class="dsnp-btn hs-btn hs-btn-sm"><span>立即检测</span></button>',
    '      </div>',
    '    </section>',
    '    <section class="dsnp-card hs-card" aria-label="插件管理">',
    '      <div class="hs-card-head"><h2 class="hs-card-title">插件管理</h2></div>',
    '      <div id="panel-list" class="hs-panel-list"></div>',
    '    </section>',
    '    <section class="dsnp-card hs-card" aria-label="插件更新">',
    '      <div class="hs-card-head" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">',
    '        <h2 class="hs-card-title">插件更新</h2>',
    '        <button type="button" id="btn-check-updates" class="dsnp-btn hs-btn hs-btn-sm"><span>检查更新</span></button>',
    '      </div>',
    '      <div id="update-meta" class="hs-ar-status" style="margin-bottom:8px;">GitHub 更新源 · 尚未检查</div>',
    '      <div id="update-list" class="hs-panel-list"></div>',
    '    </section>',
    '    <section class="dsnp-card hs-card" aria-label="DSH 上游同步">',
    '      <div class="hs-card-head" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">',
    '        <h2 class="hs-card-title">DSH 上游同步</h2>',
    '        <button type="button" id="btn-check-dsh-upstream" class="dsnp-btn hs-btn hs-btn-sm"><span>检查 DSH 上游</span></button>',
    '      </div>',
    '      <div id="dsh-upstream-meta" class="hs-ar-status" style="margin-bottom:8px;">2 个迁移插件 · 尚未检查</div>',
    '      <div id="dsh-upstream-list" class="hs-panel-list"></div>',
    '    </section>',
    '    <section class="dsnp-card hs-card" data-focal="true" aria-label="宿主状态">',
    '      <div class="hs-card-head"><h2 class="hs-card-title">宿主状态</h2></div>',
    '      <div class="hs-stats">',
    '        <div class="hs-stat-box"><span class="hs-stat-key">版本</span><span class="hs-stat-val mono" id="stat-version">v' + version + '</span></div>',
    '        <div class="hs-stat-box"><span class="hs-stat-key">已启用插件</span><span class="hs-stat-val mono" id="stat-count">0 / 0</span></div>',
    '        <div class="hs-stat-box"><span class="hs-stat-key">回环地址</span><span class="hs-stat-val mono" id="stat-origin">127.0.0.1</span></div>',
    '      </div>',
    '    </section>',
    '  </div>',
    '  <aside class="hs-right-col" aria-label="插件设置分屏">',
    '    <div class="dsnp-topbar hs-split-head">',
    '      <div class="hs-split-title-wrap">',
    '        <span class="hs-dot" id="hs-split-dot"></span>',
    '        <h2 class="hs-split-title" id="hs-split-title">插件设置</h2>',
    '        <span class="dsnp-badge hs-split-tag">设置</span>',
    '      </div>',
    '      <div class="hs-split-actions">',
    '        <button type="button" id="btn-split-refresh" class="dsnp-btn hs-btn hs-btn-sm"><span>刷新</span></button>',
    '        <button type="button" id="btn-split-close" class="dsnp-btn hs-btn hs-btn-sm"><span>关闭分屏</span></button>',
    '      </div>',
    '    </div>',
    '    <div id="hs-split-frame-wrap" class="hs-split-frame-wrap">',
    '      <div id="hs-split-loading" class="hs-split-loading is-hidden">正在加载…</div>',
    '      <iframe id="hs-plugin-frame" class="hs-plugin-frame" title="插件设置" allow="clipboard-read; clipboard-write"></iframe>',
    '    </div>',
    '  </aside>',
    '</main>',
    '<div id="hs-toast" class="dsnp-popover hs-toast" role="status" aria-live="polite"></div>',
    '<script>' + clientScript + '</script>',
    '</body>',
    '</html>',
  
    '/*tcb-s17*/.hs-btn:focus-visible,.hs-switch input:focus-visible+.hs-switch-track,select:focus-visible,input:focus-visible{outline:2px solid var(--mood-accent);outline-offset:2px;}',].join('\n');
}
