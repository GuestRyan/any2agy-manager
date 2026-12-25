import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createEventBus, eventBridgePath, LIFECYCLE_HOOKS } from '../lib/event-bus.mjs';
import { LocalPanelHttpHost } from '../lib/local-http-host.mjs';

test('event-bus 持久化事件、生成并清理 event-bridge.json，且严格隔离 eventToken 与页面 token', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsnp-ev-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const published = [];
  const bus = createEventBus({ dataDir: tmp, onPublish: (entry) => published.push(entry) });
  assert.ok(LIFECYCLE_HOOKS.includes('onPilotDispatch'));

  const fakePool = { panels: [], statusAll: () => [], status: () => null, openPanelData: () => null };
  const host = new LocalPanelHttpHost({ pool: fakePool, eventBus: bus });
  t.after(async () => { await host.stop(); });
  await host.start();

  assert.equal(bus.writeBridgeDescriptor({ url: host.origin, token: host.eventToken, pid: process.pid }), true);
  assert.ok(fs.existsSync(eventBridgePath(tmp)));

  // Unauthorized blocked
  assert.equal((await fetch(host.origin + '/api/events/onPilotDispatch')).status, 401);
  assert.equal((await fetch(host.origin + '/api/events/notAHook', { headers: { Authorization: 'Bearer ' + host.eventToken } })).status, 404);

  // Publish via dedicated eventToken Bearer
  const pubRes = await fetch(host.origin + '/api/events/onPilotDispatch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + host.eventToken },
    body: JSON.stringify({ active: true, activeCount: 1, runIds: ['prun-9'] }),
  });
  assert.equal(pubRes.status, 200);
  const pubJson = await pubRes.json();
  assert.equal(pubJson.ok, true);
  assert.equal(pubJson.event.payload.active, true);
  assert.equal(published.length, 1);

  // Read via Bearer
  const getRes = await fetch(host.origin + '/api/events/onPilotDispatch', {
    headers: { Authorization: 'Bearer ' + host.eventToken },
  });
  assert.equal(getRes.status, 200);
  const getJson = await getRes.json();
  assert.equal(getJson.event.payload.activeCount, 1);

  // Strict token isolation: page ?token= cannot access /api/events*, eventToken cannot access normal routes
  assert.equal((await fetch(host.origin + '/api/events?token=' + encodeURIComponent(host.token))).status, 401);
  assert.equal((await fetch(host.origin + '/api/events/onPilotDispatch?token=' + encodeURIComponent(host.token))).status, 401);
  assert.equal((await fetch(host.origin + '/healthz', { headers: { Authorization: 'Bearer ' + host.eventToken } })).status, 401);

  // Read all via dedicated eventToken Bearer
  const allRes = await fetch(host.origin + '/api/events', {
    headers: { Authorization: 'Bearer ' + host.eventToken },
  });
  assert.equal(allRes.status, 200);
  const allJson = await allRes.json();
  assert.equal(allJson.events.onPilotDispatch.payload.active, true);

  // Reject spoofed Host header (DNS-rebinding defense)
  const spoofStatus = await new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port: host.port,
      path: '/api/events',
      method: 'GET',
      headers: { Authorization: 'Bearer ' + host.eventToken, Host: 'evil.example:80' },
    }, (res) => { res.resume(); resolve(res.statusCode); });
    req.on('error', reject);
    req.end();
  });
  assert.equal(spoofStatus, 403);

  // Clean up only own descriptor
  assert.equal(bus.removeOwnBridgeDescriptor(process.pid + 999), false);
  assert.equal(bus.removeOwnBridgeDescriptor(process.pid), true);
  assert.equal(fs.existsSync(eventBridgePath(tmp)), false);
});
