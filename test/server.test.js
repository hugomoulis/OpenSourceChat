const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const WebSocket = require('ws');
const { start } = require('../server');

const root = path.join(__dirname, '..');
const PASSWORD = 'test-password-123';
let app;
let base;
let dir;

test.before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'osc-'));
  for (const name of ['public', 'config.js']) fs.cpSync(path.join(root, name), path.join(dir, name), { recursive: true });
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
  app = await start({ password: PASSWORD, baseDir: dir, overrides: { PORT: 0, RATE_LIMIT_MS: 0 } });
  base = `http://localhost:${app.port}`;
});

test.after(async () => {
  await app.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

function connect(headers = {}) {
  const ws = new WebSocket(`ws://localhost:${app.port}`, { headers });
  ws.inbox = [];
  ws.on('message', data => ws.inbox.push(JSON.parse(data)));
  ws.on('error', () => {});
  return ws;
}

const opened = ws => new Promise((resolve, reject) => ws.once('open', resolve).once('error', reject));
const pause = (ms = 150) => new Promise(resolve => setTimeout(resolve, ms));
const post = (url, body, headers = {}) => fetch(base + url, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...headers },
  body: body && JSON.stringify(body),
});
const login = async () => ({ 'x-admin-token': (await (await post('/api/admin/login', { password: PASSWORD })).json()).token });

test('messages use the registered username and never expose the IP hash', async () => {
  const ws = connect();
  await opened(ws);
  ws.send(JSON.stringify({ type: 'setUsername', user: 'alice' }));
  ws.send(JSON.stringify({ type: 'message', user: '<img src=x>', text: '<b>hi</b>' }));
  await pause();
  const message = ws.inbox.find(m => m.type === 'message');
  assert.strictEqual(message.user, 'alice');
  assert.strictEqual(message.text, '&lt;b&gt;hi&lt;/b&gt;');
  assert.strictEqual(message._ipHash, undefined);
  const headers = await login();
  const clients = await (await fetch(`${base}/api/admin/clients`, { headers })).json();
  assert.deepStrictEqual(clients.map(c => c.username), ['alice']);
  ws.close();
  await pause();
});

test('invalid usernames are rejected', async () => {
  const ws = connect();
  await opened(ws);
  ws.send(JSON.stringify({ type: 'setUsername', user: "a.b'c" }));
  await pause();
  assert.ok(ws.inbox.some(m => m.type === 'usernameRejected'));
  ws.close();
  await pause();
});

test('foreign origins cannot open a WebSocket', async () => {
  await assert.rejects(opened(connect({ origin: 'https://evil.example' })));
});

test('a spoofed X-Forwarded-For cannot ban a third party', async () => {
  for (let i = 0; i < 40; i++) connect({ 'x-forwarded-for': '203.0.113.50' });
  await pause(500);
  const headers = await login();
  const bans = await (await fetch(`${base}/api/admin/bans`, { headers })).json();
  const stored = fs.readFileSync(path.join(dir, 'bans.json'), 'utf8');
  assert.strictEqual(bans.length, 1);
  assert.ok(!stored.includes('203.0.113.50'));
  await post('/api/admin/unban', { index: 0 }, headers);
});

test('admin buttons work with a token and are refused without one', async () => {
  const headers = await login();
  for (const action of ['lock', 'unlock', 'clear-chat', 'clear-logs']) {
    assert.strictEqual((await post(`/api/admin/${action}`)).status, 401);
    assert.strictEqual((await post(`/api/admin/${action}`, {}, headers)).status, 200);
  }
});

test('/legal is gone, bad input does not crash, security headers are set', async () => {
  const headers = await login();
  assert.strictEqual((await fetch(`${base}/legal`)).status, 404);
  assert.strictEqual((await post('/api/admin/channels/create', { name: { length: 5 } }, headers)).status, 400);
  const response = await fetch(base);
  assert.match(response.headers.get('content-security-policy'), /script-src 'self'/);
  assert.strictEqual(response.headers.get('access-control-allow-origin'), null);
  for (const url of ['/vendor/marked.js', '/vendor/purify.js', '/vendor/fontawesome/css/all.min.css', '/vendor/fontawesome/webfonts/fa-solid-900.woff2']) {
    assert.strictEqual((await fetch(base + url)).status, 200, url);
  }
});

test('robots.txt points to the sitemap with a full URL', async () => {
  const robots = await (await fetch(`${base}/robots.txt`)).text();
  assert.ok(robots.includes(`Sitemap: ${base}/sitemap.xml`));
  const sitemap = await (await fetch(`${base}/sitemap.xml`)).text();
  assert.ok(sitemap.includes(`<loc>${base}/</loc>`));
});

test('wrong passwords lock the login', async () => {
  for (let i = 0; i < 5; i++) assert.strictEqual((await post('/api/admin/login', { password: 'nope' })).status, 401);
  assert.strictEqual((await post('/api/admin/login', { password: PASSWORD })).status, 429);
});
