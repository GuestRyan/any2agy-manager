#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pluginDataDir, leaderFilePath } from '../lib/panel-registry.mjs';
import { discoverSidecarLeaderPids } from '../lib/reload-controller.mjs';
import {
  VALID_RELOAD_MODES,
  isLoopbackAddress,
  queryActiveConversations,
  readReloadBridgeDescriptor,
  readLastScheduledReload,
  readLastRestartReceipt,
} from '../lib/idle-reload-scheduler.mjs';

const USAGE = [
  'any2agy-manager 无活跃对话自动重启/重载 CLI',
  '',
  '用法:',
  '  node scripts/reload-cli.mjs <command> [options]',
  '',
  '命令:',
  '  check      检查当前活跃对话（含近期子会话）与后台服务状态',
  '  schedule   预约在全部对话空闲并稳定 settle 秒后自动重载/重启（经后台服务执行）',
  '  reload     立即重载插件服务；若 mode 为 page/app，默认先核验无活跃对话',
  '  status     查询当前预约任务、上次预约与重启回执',
  '  cancel     取消当前等待中的自动重载/重启预约',
  '',
  '参数:',
  '  --mode <plugins|page|app>   重载模式（schedule 默认 app，reload 默认 plugins）',
  '  --settle-sec <N>            连续空闲稳定秒数（默认 4）',
  '  --poll-ms <N>               轮询间隔毫秒数（默认 1500）',
  '  --timeout-sec <N>           预约超时秒数（默认 600）',
  '  --reason <text>             记录本次操作原因',
  '  --now                       立即执行 reload（默认值）',
  '  --force                     跳过 page/app 的活跃对话保护（慎用）',
  '  --wait-ready                plugins 重载后等待新后台服务 PID 就绪',
  '  --wait-timeout-sec <N>      等待就绪超时秒数（默认 12）',
  '  --data-dir <path>           覆盖插件数据目录',
  '  -h, --help                  显示帮助',
].join('\n');

function parseCliArgs(argv) {
  const args = Array.isArray(argv) ? argv : [];
  const positionals = [];
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const token = String(args[i]);
    if (token === '--') {
      positionals.push(...args.slice(i + 1).map(String));
      break;
    }
    if (token === '-h' || token === '--help') {
      flags.help = true;
      continue;
    }
    if (token.startsWith('--')) {
      const eq = token.indexOf('=');
      if (eq >= 0) {
        flags[token.slice(2, eq)] = token.slice(eq + 1);
      } else {
        const key = token.slice(2);
        const next = args[i + 1];
        if (next !== undefined && !String(next).startsWith('--')) {
          flags[key] = String(next);
          i += 1;
        } else {
          flags[key] = true;
        }
      }
      continue;
    }
    positionals.push(token);
  }
  return { command: positionals[0] || '', flags };
}

function defaultIsPidAlive(pid) {
  const num = Number(pid);
  if (!Number.isInteger(num) || num <= 0) return false;
  try {
    process.kill(num, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

function readOwnLeaderRecord(dataDir) {
  try {
    const p = leaderFilePath(dataDir);
    if (!fs.existsSync(p)) return null;
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (!raw || typeof raw !== 'object') return null;
    const pid = Number(raw.pid);
    if (!Number.isInteger(pid) || pid <= 0) return null;
    return { pid, updatedAtMs: Number(raw.updatedAt || raw.updatedAtMs || 0) };
  } catch {
    return null;
  }
}

function parseLoopbackOrigin(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' && isLoopbackAddress(parsed.host);
  } catch {
    return false;
  }
}

async function callSidecarJson({ descriptor, method = 'GET', pathname, body, timeoutMs = 5000, fetchImpl }) {
  if (!descriptor || !parseLoopbackOrigin(descriptor.url) || !descriptor.token) {
    return { ok: false, status: 0, error: 'sidecar_unreachable', message: '未找到有效的 reload-bridge.json 描述符' };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (typeof timer.unref === 'function') timer.unref();
  try {
    const res = await fetchImpl(`${descriptor.url}${pathname}`, {
      method,
      headers: {
        Authorization: `Bearer ${descriptor.token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    if (text) {
      try { json = JSON.parse(text); } catch { json = null; }
    }
    return { ok: res.ok, status: res.status, json, error: res.ok ? null : (json?.error || ('HTTP ' + res.status)), message: json?.message || '' };
  } catch (err) {
    return { ok: false, status: 0, error: 'sidecar_unreachable', message: String(err && err.message || err) };
  } finally {
    clearTimeout(timer);
  }
}

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toFiniteMs(raw, scale, fallback) {
  if (raw === undefined || raw === true) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.round(n * scale);
}

export async function runReloadCli(argv = process.argv.slice(2), deps = {}) {
  const env = deps.env || process.env;
  const fetchImpl = deps.fetchImpl || globalThis.fetch;
  const queryActive = deps.queryActive || ((opts) => queryActiveConversations({ ...opts, fetchImpl }));
  const killImpl = deps.killImpl || ((pid, sig) => process.kill(pid, sig));
  const isPidAlive = deps.isPidAlive || defaultIsPidAlive;
  const sleep = deps.sleep || defaultSleep;
  const nowFn = deps.now || Date.now;
  const writeOut = deps.writeOut || ((text) => process.stdout.write(text + '\n'));
  const readBridge = deps.readBridge || readReloadBridgeDescriptor;
  const discoverLeaders = deps.discoverLeaders || discoverSidecarLeaderPids;

  const { command, flags } = parseCliArgs(argv);
  if (!command || flags.help || command === 'help') {
    writeOut(USAGE);
    return { exitCode: command || flags.help ? 0 : 1, output: USAGE };
  }

  const dataDir = typeof flags['data-dir'] === 'string' && flags['data-dir'].trim()
    ? path.resolve(flags['data-dir'].trim())
    : pluginDataDir(env);
  const lsAddress = String(env.ANTIGRAVITY_LS_ADDRESS || '').trim();
  const csrfToken = String(env.ANTIGRAVITY_CSRF_TOKEN || '').trim();
  const callerConversationId = String(env.ANTIGRAVITY_CONVERSATION_ID || '').trim();

  const emit = (exitCode, payload) => {
    writeOut(JSON.stringify(payload, null, 2));
    return { exitCode, payload };
  };

  if (command === 'check') {
    const conv = await queryActive({ lsAddress, csrfToken, callerConversationId, checkChildren: true });
    const desc = readBridge(dataDir);
    let sidecar = { reachable: false, pid: desc?.pid || null, pending: null };
    if (desc) {
      const sc = await callSidecarJson({ descriptor: desc, method: 'GET', pathname: '/api/reload/schedule', fetchImpl });
      if (sc.ok && sc.json) {
        sidecar = { reachable: true, pid: desc.pid, pending: sc.json.pending || null };
      }
    }
    return emit(conv.ok ? 0 : 1, {
      ok: Boolean(conv.ok),
      command: 'check',
      conversationCheck: conv,
      sidecar,
    });
  }

  if (command === 'status') {
    const desc = readBridge(dataDir);
    let statusPayload = null;
    let via = 'disk';
    if (desc) {
      const sc = await callSidecarJson({ descriptor: desc, method: 'GET', pathname: '/api/reload/schedule', fetchImpl });
      if (sc.ok && sc.json) {
        statusPayload = sc.json;
        via = 'sidecar';
      }
    }
    if (!statusPayload) {
      statusPayload = {
        ok: true,
        pending: null,
        last: readLastScheduledReload(dataDir),
        lastRestart: readLastRestartReceipt(dataDir),
      };
    }
    let activeConversations = null;
    if (lsAddress && csrfToken) {
      activeConversations = await queryActive({ lsAddress, csrfToken, callerConversationId, checkChildren: true });
    }
    return emit(0, {
      ok: true,
      command: 'status',
      via,
      sidecarPid: via === 'sidecar' ? desc.pid : null,
      ...statusPayload,
      ...(activeConversations ? { conversationCheck: activeConversations } : {}),
    });
  }

  if (command === 'cancel') {
    const desc = readBridge(dataDir);
    if (!desc) {
      return emit(1, { ok: false, error: 'sidecar_unreachable', message: '未找到运行中的后台服务 reload-bridge.json' });
    }
    const reason = typeof flags.reason === 'string' && flags.reason.trim() ? flags.reason.trim() : 'cli_cancelled';
    const sc = await callSidecarJson({ descriptor: desc, method: 'DELETE', pathname: '/api/reload/schedule', body: { reason }, fetchImpl });
    if (!sc.ok || !sc.json) {
      return emit(1, { ok: false, error: sc.error || 'cancel_failed', message: sc.message || '取消预约失败' });
    }
    return emit(0, sc.json);
  }

  if (command === 'schedule') {
    const mode = typeof flags.mode === 'string' ? flags.mode.trim().toLowerCase() : 'app';
    if (!VALID_RELOAD_MODES.has(mode)) {
      return emit(1, { ok: false, error: 'invalid_mode', message: '不支持的模式: ' + mode });
    }
    if (!isLoopbackAddress(lsAddress) || !csrfToken) {
      return emit(1, {
        ok: false,
        error: 'missing_credentials',
        message: '需要有效的本机回环 ANTIGRAVITY_LS_ADDRESS 与 ANTIGRAVITY_CSRF_TOKEN 环境变量',
      });
    }
    const desc = readBridge(dataDir);
    if (!desc) {
      return emit(1, {
        ok: false,
        error: 'sidecar_unreachable',
        message: '未找到 reload-bridge.json；请先运行 reload --mode plugins --now --wait-ready 以加载新版 any2agy-manager 后台服务',
      });
    }
    const body = {
      mode,
      lsAddress,
      csrfToken,
      callerConversationId,
      checkChildren: true,
      settleMs: toFiniteMs(flags['settle-sec'], 1000, 4000),
      pollIntervalMs: toFiniteMs(flags['poll-ms'], 1, 1500),
      timeoutMs: toFiniteMs(flags['timeout-sec'], 1000, 600_000),
      reason: typeof flags.reason === 'string' ? flags.reason.trim() : '',
    };
    const sc = await callSidecarJson({ descriptor: desc, method: 'POST', pathname: '/api/reload/schedule', body, timeoutMs: 8000, fetchImpl });
    if (!sc.ok || !sc.json || sc.json.ok === false) {
      return emit(1, {
        ok: false,
        error: sc.json?.error || sc.error || 'schedule_failed',
        message: sc.json?.message || sc.message || '预约自动重启失败',
      });
    }
    return emit(0, { ...sc.json, via: 'sidecar' });
  }

  if (command === 'reload') {
    const mode = typeof flags.mode === 'string' ? flags.mode.trim().toLowerCase() : 'plugins';
    if (!VALID_RELOAD_MODES.has(mode)) {
      return emit(1, { ok: false, error: 'invalid_mode', message: '不支持的模式: ' + mode });
    }
    const force = Boolean(flags.force);
    if ((mode === 'page' || mode === 'app') && !force) {
      const conv = await queryActive({ lsAddress, csrfToken, callerConversationId, checkChildren: true });
      if (!conv.ok) {
        return emit(2, {
          ok: false,
          error: 'conversation_service_unreachable',
          message: conv.message || '无法核验活跃对话状态，已拒绝执行',
        });
      }
      if (conv.activeCount > 0) {
        return emit(2, {
          ok: false,
          error: 'active_conversations_present',
          message: `检测到 ${conv.activeCount} 个活跃对话，已拒绝立即执行 ${mode} 重载（可改用 schedule 预约空闲后重启，或显式传 --force）`,
          activeCount: conv.activeCount,
          activeConversations: conv.activeConversations,
        });
      }
    }

    const prevBridge = readBridge(dataDir);
    const prevLeader = readOwnLeaderRecord(dataDir);
    const previousPid = prevBridge?.pid || prevLeader?.pid || null;

    let result = null;
    let via = '';
    if (prevBridge) {
      const sc = await callSidecarJson({
        descriptor: prevBridge,
        method: 'POST',
        pathname: '/api/reload',
        body: { mode },
        timeoutMs: 8000,
        fetchImpl,
      });
      if (sc.ok && sc.json && sc.json.ok !== false) {
        result = sc.json;
        via = 'sidecar';
      } else if (sc.status >= 400 && sc.status < 500 && mode !== 'plugins') {
        return emit(1, { ok: false, error: sc.json?.error || sc.error, message: sc.json?.message || sc.message });
      }
    }

    if (!result) {
      if (mode !== 'plugins') {
        return emit(1, {
          ok: false,
          error: 'sidecar_unreachable',
          message: `无法连接后台服务以执行 ${mode} 重载，请先运行 reload --mode plugins --now --wait-ready`,
        });
      }
      const signaled = [];
      const targets = discoverLeaders({
        pluginDataRoot: path.resolve(dataDir, '..'),
        nowMs: nowFn(),
        isPidAlive,
      });
      for (const target of targets) {
        try {
          killImpl(target.pid, 'SIGTERM');
          signaled.push({ pluginId: target.pluginId, pid: target.pid, signal: 'SIGTERM' });
        } catch { /* ignore */ }
      }
      if (prevLeader && prevLeader.pid !== process.pid && isPidAlive(prevLeader.pid)) {
        const recentEnough = !prevLeader.updatedAtMs || (nowFn() - prevLeader.updatedAtMs) < 60_000;
        if (recentEnough) {
          try {
            killImpl(prevLeader.pid, 'SIGTERM');
            signaled.push({ pluginId: 'any2agy-manager', pid: prevLeader.pid, signal: 'SIGTERM' });
          } catch { /* ignore */ }
        }
      }
      via = 'bootstrap-sigterm';
      result = {
        ok: true,
        mode: 'plugins',
        restartedSidecars: signaled,
        message: signaled.length ? `已发送 SIGTERM 重载 ${signaled.length} 个后台服务` : '未发现运行中的后台服务',
      };
    }

    if (mode === 'plugins' && flags['wait-ready']) {
      const waitTimeoutMs = toFiniteMs(flags['wait-timeout-sec'], 1000, 12_000);
      const deadline = nowFn() + waitTimeoutMs;
      let ready = false;
      let newPid = null;
      while (nowFn() <= deadline) {
        await sleep(300);
        const nextDesc = readBridge(dataDir);
        if (nextDesc && nextDesc.pid && (!previousPid || nextDesc.pid !== previousPid)) {
          const probe = await callSidecarJson({ descriptor: nextDesc, method: 'GET', pathname: '/api/reload/schedule', timeoutMs: 2000, fetchImpl });
          if (probe.ok) {
            ready = true;
            newPid = nextDesc.pid;
            break;
          }
        }
      }
      return emit(ready ? 0 : 1, {
        ...result,
        ok: ready,
        via,
        previousPid,
        ready,
        newPid,
        ...(ready ? {} : { error: 'wait_ready_timeout', message: `等待新版后台服务就绪超时 (${waitTimeoutMs}ms)` }),
      });
    }

    return emit(0, { ...result, via, previousPid });
  }

  return emit(1, { ok: false, error: 'unknown_command', message: `未知命令: ${command}（可用: check / schedule / reload / status / cancel）` });
}

function isEntryPoint() {
  const argv1 = process.argv[1];
  if (!argv1) return false;
  try {
    return path.resolve(fs.realpathSync.native(argv1)).toLowerCase() === path.resolve(fileURLToPath(import.meta.url)).toLowerCase();
  } catch {
    return false;
  }
}

if (isEntryPoint()) {
  runReloadCli(process.argv.slice(2)).then((res) => {
    process.exitCode = res.exitCode;
  }).catch((err) => {
    process.stderr.write(String(err && err.message || err) + '\n');
    process.exitCode = 1;
  });
}
