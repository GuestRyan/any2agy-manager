import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.resolve(MODULE_DIR, '..', 'assets', 'fonts');

export const PANEL_STYLE_SPEC_VERSION = 'tcb-style-s19/1';
export const SUPPORTED_PANEL_MOODS = Object.freeze(['blue', 'indigo', 'emerald', 'rose', 'amber', 'slate']);
export const DEFAULT_PANEL_MOODS = Object.freeze({
  pilot: 'indigo',
  memory: 'emerald',
  xiaojiang: 'blue',
  whale: 'blue',
  workbuddy: 'amber',
});

export const FONT_FAMILY_SANS = '"Google Sans Flex", "Noto Sans SC", "PingFang SC", "Microsoft YaHei UI", sans-serif';
export const FONT_FAMILY_MONO = '"Google Sans Flex", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const LATIN_RANGE = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const LATIN_EXT_RANGE = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF';

export const MOOD_PALETTES = Object.freeze({
  blue: Object.freeze({
    accentDark: '#60a5fa',
    accentLight: '#2563eb',
    btnBgDark: 'linear-gradient(180deg, #3b82f6, #2563eb)',
    btnBgLight: 'linear-gradient(180deg, #3b82f6, #2563eb)',
    softDark: 'rgba(96, 165, 250, 0.16)',
    softLight: 'rgba(37, 99, 235, 0.12)',
    glowDark: '0 6px 20px rgba(59, 130, 246, 0.32)',
    glowLight: '0 6px 18px rgba(37, 99, 235, 0.24)',
    orb1: 'rgba(59, 130, 246, 0.20)',
    orb2: 'rgba(56, 189, 248, 0.14)',
  }),
  indigo: Object.freeze({
    accentDark: '#4a82ff',
    accentLight: '#023591',
    btnBgDark: 'linear-gradient(180deg, #0345bd, #023591)',
    btnBgLight: 'linear-gradient(180deg, #0345bd, #023591)',
    softDark: 'rgba(74, 130, 255, 0.16)',
    softLight: 'rgba(2, 53, 145, 0.11)',
    glowDark: '0 6px 20px rgba(74, 130, 255, 0.34)',
    glowLight: '0 6px 18px rgba(2, 53, 145, 0.22)',
    orb1: 'rgba(74, 130, 255, 0.20)',
    orb2: 'rgba(99, 102, 241, 0.15)',
  }),
  emerald: Object.freeze({
    accentDark: '#57B87A',
    accentLight: '#1f7340',
    btnBgDark: 'linear-gradient(180deg, #57B87A, #349158)',
    btnBgLight: 'linear-gradient(180deg, #349158, #1f7340)',
    softDark: 'rgba(87, 184, 122, 0.16)',
    softLight: 'rgba(31, 115, 64, 0.12)',
    glowDark: '0 6px 20px rgba(87, 184, 122, 0.30)',
    glowLight: '0 6px 18px rgba(31, 115, 64, 0.20)',
    orb1: 'rgba(87, 184, 122, 0.19)',
    orb2: 'rgba(45, 212, 191, 0.13)',
  }),
  rose: Object.freeze({
    accentDark: '#ff859d',
    accentLight: '#be123c',
    btnBgDark: 'linear-gradient(180deg, #e11d48, #be123c)',
    btnBgLight: 'linear-gradient(180deg, #e11d48, #be123c)',
    softDark: 'rgba(255, 133, 157, 0.16)',
    softLight: 'rgba(190, 18, 60, 0.11)',
    glowDark: '0 6px 20px rgba(225, 29, 72, 0.32)',
    glowLight: '0 6px 18px rgba(190, 18, 60, 0.22)',
    orb1: 'rgba(244, 63, 94, 0.18)',
    orb2: 'rgba(251, 113, 133, 0.13)',
  }),
  amber: Object.freeze({
    accentDark: '#fb923c',
    accentLight: '#b84705',
    btnBgDark: 'linear-gradient(180deg, #f97316, #ea580c)',
    btnBgLight: 'linear-gradient(180deg, #f97316, #ea580c)',
    softDark: 'rgba(251, 146, 60, 0.16)',
    softLight: 'rgba(184, 71, 5, 0.11)',
    glowDark: '0 6px 20px rgba(249, 115, 22, 0.32)',
    glowLight: '0 6px 18px rgba(184, 71, 5, 0.22)',
    orb1: 'rgba(249, 115, 22, 0.19)',
    orb2: 'rgba(251, 191, 36, 0.13)',
  }),
  slate: Object.freeze({
    accentDark: '#cbd5e1',
    accentLight: '#475569',
    btnBgDark: 'linear-gradient(180deg, #475569, #334155)',
    btnBgLight: 'linear-gradient(180deg, #475569, #334155)',
    softDark: 'rgba(203, 213, 225, 0.14)',
    softLight: 'rgba(71, 85, 105, 0.11)',
    glowDark: '0 6px 18px rgba(148, 163, 184, 0.20)',
    glowLight: '0 6px 16px rgba(71, 85, 105, 0.18)',
    orb1: 'rgba(148, 163, 184, 0.16)',
    orb2: 'rgba(100, 116, 139, 0.12)',
  }),
});

let cachedFontFaceCss = null;

export function buildFontFaceCss() {
  if (cachedFontFaceCss !== null) return cachedFontFaceCss;
  const files = [
    { file: 'google-sans-flex-latin-ext-wght-normal.woff2', range: LATIN_EXT_RANGE },
    { file: 'google-sans-flex-latin-wght-normal.woff2', range: LATIN_RANGE },
  ];
  const rules = [];
  for (const item of files) {
    const fullPath = path.join(FONTS_DIR, item.file);
    let dataUri = '';
    try {
      const buf = fs.readFileSync(fullPath);
      if (buf && buf.length > 0) {
        dataUri = 'data:font/woff2;base64,' + buf.toString('base64');
      }
    } catch {
      continue;
    }
    if (!dataUri) continue;
    rules.push(
      `@font-face{font-family:"Google Sans Flex";font-style:normal;font-display:swap;font-weight:1 1000;src:url("${dataUri}") format("woff2-variations");unicode-range:${item.range};}`,
    );
  }
  cachedFontFaceCss = rules.join('');
  return cachedFontFaceCss;
}

export function resolvePanelMood(panelId, explicitMood) {
  if (typeof explicitMood === 'string') {
    const normalized = explicitMood.trim().toLowerCase();
    if (SUPPORTED_PANEL_MOODS.includes(normalized)) return normalized;
  }
  if (typeof panelId === 'string') {
    const byId = DEFAULT_PANEL_MOODS[panelId.trim().toLowerCase()];
    if (byId) return byId;
  }
  return 'blue';
}

function moodVariablesFor(theme, mood) {
  const palette = MOOD_PALETTES[resolvePanelMood(null, mood)];
  const light = theme === 'light';
  return {
    '--mood-accent': light ? palette.accentLight : palette.accentDark,
    '--mood-accent-soft': light ? palette.softLight : palette.softDark,
    '--mood-btn-bg': light ? palette.btnBgLight : palette.btnBgDark,
    '--mood-glow': light ? palette.glowLight : palette.glowDark,
    '--mood-orb-1': palette.orb1,
    '--mood-orb-2': palette.orb2,
  };
}

export function buildMcpThemeVariables(theme = 'dark', mood = 'blue') {
  const isLight = theme === 'light';
  const moodVars = moodVariablesFor(isLight ? 'light' : 'dark', mood);
  const accent = moodVars['--mood-accent'];
  const bg = isLight ? '#f1f5fb' : '#0b0f17';
  const bgSecondary = isLight ? '#e8eef8' : '#111622';
  const bgTertiary = isLight ? '#ffffff' : '#161d29';
  const text = isLight ? '#161c26' : '#e6edf3';
  const muted = isLight ? '#61728a' : '#8b95a5';
  const tertiaryText = isLight ? '#738297' : '#738096';
  const cardBorder = isLight ? 'rgba(15, 23, 42, 0.09)' : 'rgba(255, 255, 255, 0.09)';
  const railBorder = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.10)';
  const ok = isLight ? '#1f7340' : '#3fb950';
  const warn = isLight ? '#b84705' : '#f59e0b';
  const danger = isLight ? '#be123c' : '#f85149';

  // Only emit official @modelcontextprotocol/ext-apps style variable keys so strict Zod checks pass.
  return {
    '--color-background-primary': bg,
    '--color-background-secondary': bgSecondary,
    '--color-background-tertiary': bgTertiary,
    '--color-background-inverse': isLight ? '#0b0f17' : '#e6edf3',
    '--color-background-ghost': 'transparent',
    '--color-text-primary': text,
    '--color-text-secondary': muted,
    '--color-text-tertiary': tertiaryText,
    '--color-text-inverse': bg,
    '--color-text-ghost': tertiaryText,
    '--color-text-danger': danger,
    '--color-text-success': ok,
    '--color-text-warning': warn,
    '--color-text-info': accent,
    '--color-border-primary': cardBorder,
    '--color-border-secondary': railBorder,
    '--color-border-tertiary': isLight ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.06)',
    '--color-ring-primary': accent,
    '--font-sans': FONT_FAMILY_SANS,
    '--font-mono': FONT_FAMILY_MONO,
    '--border-radius-sm': '6px',
    '--border-radius-md': '8px',
    '--border-radius-lg': '12px',
    '--border-radius-xl': '16px',
    '--border-radius-full': '9999px',
    '--shadow-hairline': isLight ? '0 1px 0 rgba(15, 23, 42, 0.06)' : '0 1px 0 rgba(255, 255, 255, 0.08)',
    '--shadow-sm': isLight ? '0 2px 8px rgba(15, 23, 42, 0.06)' : '0 4px 12px rgba(0, 0, 0, 0.32)',
    '--shadow-md': isLight ? '0 6px 20px rgba(15, 23, 42, 0.08)' : '0 8px 24px rgba(0, 0, 0, 0.42)',
    '--shadow-lg': isLight ? '0 16px 40px rgba(15, 23, 42, 0.16)' : '0 18px 48px rgba(0, 0, 0, 0.65)',
  };
}

export function buildTcbThemeVariables(theme = 'dark', mood = 'blue') {
  const isLight = theme === 'light';
  const moodVars = moodVariablesFor(isLight ? 'light' : 'dark', mood);
  const accent = moodVars['--mood-accent'];
  const bg = isLight ? '#f1f5fb' : '#0b0f17';
  const bgSecondary = isLight ? '#e8eef8' : '#111622';
  const text = isLight ? '#161c26' : '#e6edf3';
  const muted = isLight ? '#61728a' : '#8b95a5';
  const rim = isLight ? 'rgba(255, 255, 255, 0.84)' : 'rgba(255, 255, 255, 0.14)';
  const rail = isLight ? 'rgba(255, 255, 255, 0.74)' : 'rgba(17, 24, 39, 0.72)';
  const railBorder = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.10)';
  const railShadow = isLight
    ? '0 12px 32px rgba(15, 23, 42, 0.10), inset 0 1px 0 ' + rim
    : '0 12px 36px rgba(0, 0, 0, 0.52), inset 0 1px 0 ' + rim;
  const card = isLight
    ? 'linear-gradient(180deg, rgba(255, 255, 255, 0.94), rgba(246, 249, 255, 0.88))'
    : 'linear-gradient(180deg, rgba(22, 29, 41, 0.90), rgba(14, 19, 28, 0.93))';
  const cardBorder = isLight ? 'rgba(15, 23, 42, 0.09)' : 'rgba(255, 255, 255, 0.09)';
  const cardShadow = isLight
    ? '0 6px 20px rgba(15, 23, 42, 0.07), inset 0 1px 0 ' + rim
    : '0 6px 24px rgba(0, 0, 0, 0.38), inset 0 1px 0 ' + rim;
  const popover = isLight ? 'rgba(255, 255, 255, 0.86)' : 'rgba(20, 26, 36, 0.84)';
  const popoverBorder = isLight ? 'rgba(15, 23, 42, 0.11)' : 'rgba(255, 255, 255, 0.12)';
  const popoverShadow = isLight
    ? '0 16px 40px rgba(15, 23, 42, 0.16), inset 0 1px 0 ' + rim
    : '0 18px 48px rgba(0, 0, 0, 0.65), inset 0 1px 0 ' + rim;
  const inputBg = isLight ? 'rgba(255, 255, 255, 0.86)' : 'rgba(12, 16, 24, 0.74)';
  const inputBorder = isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.10)';
  const ok = isLight ? '#1f7340' : '#3fb950';
  const warn = isLight ? '#b84705' : '#f59e0b';
  const danger = isLight ? '#be123c' : '#f85149';

  return {
    // TCB Style S19 core tokens
    '--ease-out': 'cubic-bezier(0.23, 1, 0.32, 1)',
    '--ease-fluid': 'cubic-bezier(0.22, 1, 0.36, 1)',
    '--ease-drawer': 'cubic-bezier(0.32, 0.72, 0, 1)',
    '--ease-spring': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    '--motion-scale': '1',
    '--press-scale': '0.96',
    '--icon-stroke': '1.75',
    '--fs-xs': '11px',
    '--fs-sm': '12px',
    '--fs-base': '13px',
    '--fs-md': '15px',
    '--fs-lg': '18px',
    '--fs-xl': '22px',
    '--fs-2xl': '28px',
    '--fw-regular': '400',
    '--fw-medium': '550',
    '--fw-semibold': '600',
    '--fw-bold': '700',
    '--lh-tight': '1.25',
    '--lh-base': '1.5',
    '--lh-relaxed': '1.65',
    '--sp-1': '4px',
    '--sp-2': '8px',
    '--sp-3': '12px',
    '--sp-4': '16px',
    '--sp-5': '20px',
    '--sp-6': '24px',
    '--r-xs': '6px',
    '--r-sm': '8px',
    '--r-md': '12px',
    '--r-lg': '16px',
    '--r-full': '9999px',
    '--z-sticky': '20',
    '--z-dropdown': '40',
    '--z-modal': '60',
    '--z-popover': '80',
    '--z-toast': '100',
    '--x-bg': bg,
    '--text': text,
    '--muted': muted,
    '--surface-hover': isLight ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.06)',
    '--surface-subtle': isLight ? 'rgba(15, 23, 42, 0.04)' : 'rgba(148, 163, 184, 0.08)',
    '--mood-rim': rim,
    '--mood-accent-border': 'color-mix(in srgb, ' + accent + ' 44%, transparent)',
    '--glass-rail': rail,
    '--glass-rail-border': railBorder,
    '--glass-rail-shadow': railShadow,
    '--glass-card': card,
    '--glass-card-border': cardBorder,
    '--glass-card-shadow': cardShadow,
    '--glass-popover': popover,
    '--glass-popover-border': popoverBorder,
    '--glass-popover-shadow': popoverShadow,
    '--input-bg': inputBg,
    '--input-border': inputBorder,
    '--ok': ok,
    '--warn': warn,
    '--danger': danger,
    ...moodVars,

    // Official MCP Apps standard variables
    ...buildMcpThemeVariables(isLight ? 'light' : 'dark', mood),

    // Compatibility aliases for legacy --pt-* panels
    '--pt-bg': bg,
    '--pt-fg': text,
    '--pt-card': bgSecondary,
    '--pt-secondary': isLight ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.06)',
    '--pt-secondary-fg': isLight ? '#334155' : '#cbd5e1',
    '--pt-muted': muted,
    '--pt-border': cardBorder,
    '--pt-primary': accent,
    '--pt-success': ok,
    '--pt-warning': warn,
    '--pt-error': danger,
    '--pt-font-sans': FONT_FAMILY_SANS,
    '--pt-font-mono': FONT_FAMILY_MONO,
  };
}

function serializeVars(vars) {
  return Object.keys(vars)
    .map((key) => key + ':' + String(vars[key]).replace(/[;{}]/g, '') + ';')
    .join('');
}

function buildMoodRulesCss() {
  const parts = [];
  for (const mood of SUPPORTED_PANEL_MOODS) {
    const darkVars = serializeVars(moodVariablesFor('dark', mood));
    const lightVars = serializeVars(moodVariablesFor('light', mood));
    parts.push(`html[data-mood="${mood}"]{${darkVars}}`);
    parts.push(`html[data-theme="light"][data-mood="${mood}"]{${lightVars}}`);
  }
  return parts.join('');
}

export function buildTcbPanelStylesheet(hostContext = null, options = {}) {
  const mood = resolvePanelMood(options.panelId || hostContext?.panelId, options.mood || hostContext?.mood);
  const darkVars = {
    ...buildTcbThemeVariables('dark', mood),
    ...(hostContext?.theme !== 'light' && hostContext?.styles?.variables ? hostContext.styles.variables : {}),
  };
  const lightVars = buildTcbThemeVariables('light', mood);
  const fontFaceCss = buildFontFaceCss();
  const moodCss = buildMoodRulesCss();
  const baseRules = [
    ':root{color-scheme:dark;' + serializeVars(darkVars) + '}',
    'html[data-theme="light"]{color-scheme:light;' + serializeVars(lightVars) + '}',
    moodCss,
    'html,body{background-color:var(--x-bg);color:var(--text);font-family:var(--font-sans);font-size:var(--fs-base);line-height:var(--lh-base);font-synthesis:none;}',
    'button,input,select,textarea{font-family:var(--font-sans);font-synthesis:none;}',
    'code,pre,.mono{font-family:var(--font-mono);font-variant-numeric:tabular-nums;}',
    'input[type="checkbox"],input[type="radio"]{accent-color:var(--mood-accent);}',
    'button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,summary:focus-visible{outline:2px solid var(--mood-accent);outline-offset:2px;}',
    '*{scrollbar-width:thin;scrollbar-color:rgba(148,163,184,0.28) transparent;}',
    '*::-webkit-scrollbar{width:6px;height:6px;}',
    '*::-webkit-scrollbar-track{background:transparent;}',
    '*::-webkit-scrollbar-thumb{background:rgba(148,163,184,0.28);border-radius:var(--r-full);}',
    '*::-webkit-scrollbar-thumb:hover{background:rgba(148,163,184,0.48);}',
    '.tcb-shell,.dsnp-shell{display:flex;flex-direction:column;min-height:100vh;background:transparent;}',
    '.tcb-topbar,.dsnp-topbar{position:sticky;top:0;z-index:var(--z-sticky);min-height:56px;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:var(--glass-rail);border-bottom:1px solid var(--glass-rail-border);box-shadow:var(--glass-rail-shadow);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);}',
    '.tcb-brand-dot,.dsnp-brand-dot{width:8px;height:8px;border-radius:var(--r-full);background:var(--mood-accent);flex:0 0 auto;}',
    '.tcb-stage,.dsnp-stage{flex:1 1 auto;overflow-y:auto;scrollbar-gutter:stable;padding:16px 20px 24px;background:transparent;}',
    '.tcb-card,.dsnp-card{background:var(--glass-card);border:1px solid var(--glass-card-border);border-radius:var(--r-md);box-shadow:var(--glass-card-shadow);padding:var(--sp-4);backdrop-filter:none;-webkit-backdrop-filter:none;transition:border-color 160ms var(--ease-out);}',
    '.tcb-card[data-focal="true"],.dsnp-card[data-focal="true"]{border-color:var(--mood-accent-border);}',
    '.tcb-card-interactive:hover,.dsnp-card-interactive:hover{border-color:var(--mood-accent-border);}',
    '.tcb-popover,.dsnp-popover{background:var(--glass-popover);border:1px solid var(--glass-popover-border);border-radius:var(--r-md);box-shadow:var(--glass-popover-shadow);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);}',
    '.tcb-btn,.dsnp-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 12px;border-radius:var(--r-sm);border:1px solid var(--input-border);background:var(--input-bg);color:var(--text);font-size:var(--fs-sm);font-weight:var(--fw-medium);line-height:1;cursor:pointer;white-space:nowrap;transition:background-color 140ms var(--ease-out),border-color 140ms var(--ease-out),color 140ms var(--ease-out),transform 140ms var(--ease-out);}',
    '@media (hover:hover) and (pointer:fine){.tcb-btn:hover:not(:disabled),.dsnp-btn:hover:not(:disabled){background:var(--surface-hover);border-color:var(--mood-accent-border);}}',
    '.tcb-btn:active:not(:disabled),.dsnp-btn:active:not(:disabled){transform:scale(var(--press-scale));}',
    '.tcb-btn:disabled,.dsnp-btn:disabled{opacity:0.45;cursor:not-allowed;}',
    '.tcb-btn-sm,.dsnp-btn-sm{height:26px;padding:0 9px;border-radius:var(--r-xs);font-size:var(--fs-xs);}',
    '.tcb-btn-primary,.dsnp-btn-primary{background:var(--mood-btn-bg);border-color:color-mix(in srgb,var(--mood-accent) 68%,transparent);color:#ffffff;font-weight:var(--fw-semibold);box-shadow:inset 0 1px 0 rgba(255,255,255,0.22);}',
    '@media (hover:hover) and (pointer:fine){.tcb-btn-primary:hover:not(:disabled),.dsnp-btn-primary:hover:not(:disabled){background:var(--mood-btn-bg);border-color:var(--mood-accent);box-shadow:var(--mood-glow),inset 0 1px 0 rgba(255,255,255,0.28);}}',
    '.tcb-btn-danger,.dsnp-btn-danger{color:var(--danger);border-color:color-mix(in srgb,var(--danger) 36%,transparent);background:color-mix(in srgb,var(--danger) 10%,transparent);}',
    '@media (hover:hover) and (pointer:fine){.tcb-btn-danger:hover:not(:disabled),.dsnp-btn-danger:hover:not(:disabled){background:color-mix(in srgb,var(--danger) 18%,transparent);border-color:color-mix(in srgb,var(--danger) 58%,transparent);}}',
    '.tcb-tabs,.dsnp-tabs{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:var(--r-full);background:var(--input-bg);border:1px solid var(--input-border);}',
    '.tcb-tab,.dsnp-tab{border:0;background:transparent;color:var(--muted);height:26px;padding:0 11px;border-radius:var(--r-full);font-size:var(--fs-sm);font-weight:var(--fw-medium);cursor:pointer;transition:background-color 140ms var(--ease-out),color 140ms var(--ease-out),box-shadow 140ms var(--ease-out),transform 140ms var(--ease-out);}',
    '.tcb-tab:hover,.dsnp-tab:hover{color:var(--text);background:var(--surface-hover);}',
    '.tcb-tab:active,.dsnp-tab:active{transform:scale(var(--press-scale));}',
    '.tcb-tab.active,.dsnp-tab.active{background:var(--mood-accent-soft);color:var(--text);box-shadow:inset 0 0 0 1px var(--mood-accent-border),inset 0 1px 0 var(--mood-rim);}',
    '.tcb-switch{position:relative;display:inline-block;width:38px;height:22px;flex:0 0 38px;cursor:pointer;}',
    '.tcb-switch input{position:absolute;opacity:0;width:0;height:0;pointer-events:none;}',
    '.tcb-switch-track{position:absolute;inset:0;border-radius:var(--r-full);background:rgba(148,163,184,0.28);border:1px solid var(--input-border);transition:background-color 160ms var(--ease-out),border-color 160ms var(--ease-out);}',
    '.tcb-switch-track::after{content:"";position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:var(--r-full);background:#ffffff;box-shadow:0 1px 3px rgba(0,0,0,0.38);transition:transform 180ms var(--ease-spring);}',
    '.tcb-switch input:checked+.tcb-switch-track{background:var(--mood-accent);border-color:color-mix(in srgb,var(--mood-accent) 72%,#ffffff);}',
    '.tcb-switch input:checked+.tcb-switch-track::after{transform:translateX(16px);}',
    '.tcb-switch input:focus-visible+.tcb-switch-track{outline:2px solid var(--mood-accent);outline-offset:2px;}',
    '.tcb-switch input:disabled+.tcb-switch-track{opacity:0.45;cursor:not-allowed;}',
    '.tcb-toggle-chip{position:relative;display:inline-flex;align-items:center;height:28px;padding:0 10px;border-radius:var(--r-sm);border:1px solid var(--input-border);background:var(--input-bg);color:var(--muted);font-size:var(--fs-sm);font-weight:var(--fw-medium);line-height:1;cursor:pointer;user-select:none;transition:background-color 140ms var(--ease-out),border-color 140ms var(--ease-out),color 140ms var(--ease-out),transform 140ms var(--ease-out);}',
    '.tcb-toggle-chip input{position:absolute;opacity:0;width:0;height:0;pointer-events:none;}',
    '.tcb-toggle-chip:hover{color:var(--text);border-color:var(--mood-accent-border);}',
    '.tcb-toggle-chip:active{transform:scale(var(--press-scale));}',
    '.tcb-toggle-chip.is-active,.tcb-toggle-chip:has(input:checked){background:var(--mood-accent-soft);border-color:var(--mood-accent-border);color:var(--mood-accent);}',
    '.tcb-toggle-chip:has(input:focus-visible){outline:2px solid var(--mood-accent);outline-offset:2px;}',
    '.tcb-input,.dsnp-input{min-height:32px;padding:0 10px;border-radius:var(--r-sm);border:1px solid var(--input-border);background:var(--input-bg);color:var(--text);font-size:var(--fs-sm);}',
    '.tcb-badge,.dsnp-badge{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:var(--r-full);font-size:var(--fs-xs);font-weight:var(--fw-medium);font-variant-numeric:tabular-nums;}',
    '.tcb-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:32px;}',
    'html[data-motion="off"] *,html[data-motion="off"] *::before,html[data-motion="off"] *::after{animation:none!important;transition:none!important;}',
    'html[data-motion="off"] .tcb-btn:active,html[data-motion="off"] .dsnp-btn:active,html[data-motion="off"] .tcb-tab:active,html[data-motion="off"] .dsnp-tab:active,html[data-motion="off"] .tcb-toggle-chip:active{transform:none!important;}',
  ].join('');
  return fontFaceCss + baseRules;
}
