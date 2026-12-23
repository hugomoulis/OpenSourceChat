const express = require('express');
const helmet = require('helmet');
const fs = require('fs');
const path = require('path');
const { clientIp } = require('./security');

const LEGAL_KEYS = ['legalNotice', 'privacyPolicy', 'terms', 'chatRules'];
const MAX_CHANNELS = 50;

function createApp({ baseDir, config, store, auth, getChat }) {
  const app = express();
  const publicDir = path.join(baseDir, 'public');
  const page = name => path.join(publicDir, name);
  const vendor = name => path.join(path.dirname(require.resolve(`${name}/package.json`)));
  const legalFile = page('legal.json');

  app.set('trust proxy', config.TRUST_PROXY ? 1 : false);
  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'font-src': ["'self'"],
        'img-src': ["'self'", 'data:'],
        'connect-src': ["'self'"],
        'upgrade-insecure-requests': null,
      },
    },
    crossOriginOpenerPolicy: false,
    originAgentCluster: false,
    strictTransportSecurity: { maxAge: 31536000, includeSubDomains: false },
  }));
  app.use(express.json({ limit: '10kb' }));
  app.use((req, res, next) => {
    req.body = req.body || {};
    next();
  });

  app.use('/vendor/fontawesome/css', express.static(path.join(vendor('@fortawesome/fontawesome-free'), 'css')));
  app.use('/vendor/fontawesome/webfonts', express.static(path.join(vendor('@fortawesome/fontawesome-free'), 'webfonts')));
  app.get('/vendor/marked.js', (_, res) => res.sendFile(path.join(baseDir, 'node_modules/marked/lib/marked.umd.js')));
  app.get('/vendor/purify.js', (_, res) => res.sendFile(path.join(baseDir, 'node_modules/dompurify/dist/purify.min.js')));
  app.use(express.static(publicDir, { etag: false, lastModified: false, setHeaders: res => res.setHeader('Cache-Control', 'no-store') }));

  app.get('/admin', (_, res) => res.sendFile(page('admin.html')));
  app.get('/admin/docs', (_, res) => res.sendFile(page('docs.html')));
  const siteUrl = req => `${req.protocol}://${encodeURI(req.get('host') || '').replace(/[<>&]/g, '')}`;
  app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/

Sitemap: ${siteUrl(req)}/sitemap.xml
`));
  app.get('/sitemap.xml', (req, res) => {
    const base = siteUrl(req);
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${base}/</loc><priority>1.0</priority></url>
</urlset>`);
  });

  app.get('/api/stats', (_, res) => {
    const users = getChat().clients().map(({ id, username }) => ({ id, username }));
    res.json({ count: users.length, users });
  });
  app.get('/api/config', (_, res) => res.json({
    serverName: config.SERVER_NAME,
    version: config.VERSION,
    lang: config.LANG,
    maxMessageLength: config.MAX_MESSAGE_LENGTH,
    minUsernameLength: config.MIN_USERNAME_LENGTH,
    maxUsernameLength: config.MAX_USERNAME_LENGTH,
    rateLimitMs: config.RATE_LIMIT_MS,
    theme: config.THEME || {},
    credits: config.CREDITS || { enabled: true, showTechs: true, showVersion: true, customMessage: '', showGithubLink: false, githubRepo: '' },
    features: config.FEATURES || { showLegal: true, showSettings: true, showOnlineCount: true, allowUsernameChange: true },
  }));
  app.get('/api/channels', (_, res) => res.json(store.channels));

  function loadLegal() {
    try {
      return JSON.parse(fs.readFileSync(legalFile, 'utf8'));
    } catch {
      return Object.fromEntries(LEGAL_KEYS.map(key => [key, '']));
    }
  }
  app.get('/api/legal', (_, res) => res.json(loadLegal()));

  app.post('/api/admin/login', (req, res) => {
    const result = auth.login(clientIp(req, config.TRUST_PROXY), req.body.password);
    if (result.token) return res.json({ success: true, token: result.token });
    const error = result.status === 429 ? 'Too many attempts. Try again later.' : 'Incorrect password';
    res.status(result.status).json({ success: false, error });
  });

  const admin = express.Router();
  admin.use((req, res, next) => auth.isValid(req.headers['x-admin-token']) ? next() : res.status(401).json({ error: 'Unauthorized' }));
  const result = (res, success, message) => res.json({ success, message });
  const bad = (res, error, status = 400) => res.status(status).json({ error });
  const text = value => typeof value === 'string' && value.trim() ? value.slice(0, 500) : '';

  admin.get('/clients', (_, res) => res.json(getChat().clients().map(({ id, username }) => ({ id, username }))));
  admin.post('/warn', (req, res) => {
    const message = text(req.body.message);
    if (!req.body.id || !message) return bad(res, 'id and message required');
    result(res, getChat().warn(req.body.id, message), 'Warning');
  });
  admin.post(['/kick', '/kick-user'], (req, res) => {
    if (!req.body.id) return bad(res, 'id required');
    result(res, getChat().kick(req.body.id), 'Kick');
  });
  admin.post('/ban-user', (req, res) => {
    const reason = text(req.body.reason);
    if (!req.body.id || !reason) return bad(res, 'id and reason required');
    result(res, getChat().ban(info => info.id === req.body.id, reason), 'Ban');
  });
  admin.post('/ban', (req, res) => {
    const username = text(req.body.username);
    const reason = text(req.body.reason);
    if (!username || !reason) return bad(res, 'username and reason required');
    let banned = getChat().ban(info => info.username === username, reason);
    if (!banned) {
      const found = Object.entries(store.tracking).find(([, data]) => data.usernames.includes(username));
      if (found) {
        store.addBan({ ipHash: found[0], username, reason });
        banned = true;
      }
    }
    result(res, banned, banned ? 'User banned' : 'User not found');
  });
  admin.get('/bans', (_, res) => res.json(store.bans.map(({ username, reason, date }, index) => ({ index, username, reason, date }))));
  admin.post('/unban', (req, res) => {
    const { index } = req.body;
    if (!Number.isInteger(index) || index < 0 || index >= store.bans.length) return bad(res, 'Ban not found', 404);
    store.removeBan(index);
    result(res, true, 'Unbanned');
  });
  admin.get('/ip-tracking', (_, res) => {
    const online = new Set(getChat().clients().map(info => store.hash(info.ip)));
    const list = Object.entries(store.tracking).map(([key, data]) => ({
      usernames: data.usernames,
      lastSeen: data.lastSeen,
      online: online.has(key),
      banned: store.bans.some(ban => ban.ipHash === key),
    }));
    list.sort((a, b) => Number(b.online) - Number(a.online) || new Date(b.lastSeen) - new Date(a.lastSeen));
    res.json(list);
  });
  admin.post('/note', (req, res) => {
    const entry = Object.values(store.tracking).find(data => data.usernames.includes(req.body.username));
    if (!entry) return bad(res, 'User not found in tracking', 404);
    entry.notes = text(req.body.note);
    store.saveTracking();
    result(res, true, 'Saved');
  });
  admin.get('/messages', (_, res) => {
    const online = new Set(getChat().clients().map(info => store.hash(info.ip)));
    const list = Object.entries(store.history).flatMap(([channelId, messages]) => {
      const channel = store.channels.find(c => c.id === channelId)?.name || channelId;
      return messages.map(({ _ipHash, ...message }) => ({ ...message, channel, channelId, online: online.has(_ipHash) }));
    });
    list.sort((a, b) => new Date(b.time) - new Date(a.time));
    res.json(list);
  });
  admin.post('/delete-message', (req, res) => {
    for (const [channelId, messages] of Object.entries(store.history)) {
      const index = messages.findIndex(m => m.id === req.body.id);
      if (index === -1) continue;
      const [deleted] = messages.splice(index, 1);
      store.saveHistory();
      getChat().broadcast({ type: 'messageDeleted', id: deleted.id, user: deleted.user, channelId });
      return result(res, true, 'Deleted');
    }
    bad(res, 'Message not found', 404);
  });
  admin.post('/clear-logs', (_, res) => {
    fs.writeFileSync(path.join(baseDir, 'logs.txt'), '', 'utf8');
    result(res, true, 'Logs cleared');
  });
  admin.post('/clear-chat', (req, res) => {
    const { channelId } = req.body;
    for (const key of Object.keys(store.history)) if (!channelId || key === channelId) store.history[key] = [];
    store.saveHistory();
    getChat().broadcast({ type: 'chatCleared', channelId: channelId || null });
    result(res, true, 'Chat history cleared');
  });
  const lock = locked => (_, res) => {
    getChat().state.locked = locked;
    getChat().broadcast({ type: 'chatLocked', locked });
    result(res, true, locked ? 'Chat locked' : 'Chat unlocked');
  };
  admin.post('/lock', lock(true));
  admin.post('/unlock', lock(false));
  admin.get('/lock-status', (_, res) => res.json({ locked: getChat().state.locked }));

  const channelsChanged = () => {
    store.saveChannels();
    store.saveHistory();
    getChat().broadcast({ type: 'channelsUpdated', channels: store.channels });
  };
  admin.post('/channels/create', (req, res) => {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (name.length < 2 || name.length > 30) return bad(res, 'Name required (2-30 chars)');
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (!/[a-z0-9]/.test(id)) return bad(res, 'Name needs a letter or a digit');
    if (store.channels.some(c => c.id === id)) return bad(res, 'Channel already exists', 409);
    if (store.channels.length >= MAX_CHANNELS) return bad(res, 'Too many channels');
    store.channels.push({ id, name });
    store.history[id] = [];
    channelsChanged();
    res.json({ success: true, channel: { id, name } });
  });
  admin.post('/channels/delete', (req, res) => {
    const index = store.channels.findIndex(c => c.id === req.body.id);
    if (req.body.id === 'general') return bad(res, 'Cannot delete general channel');
    if (index === -1) return bad(res, 'Channel not found', 404);
    store.channels.splice(index, 1);
    delete store.history[req.body.id];
    channelsChanged();
    res.json({ success: true });
  });
  admin.post('/legal', (req, res) => {
    const data = loadLegal();
    for (const key of LEGAL_KEYS) if (typeof req.body[key] === 'string') data[key] = req.body[key];
    fs.writeFileSync(legalFile, JSON.stringify(data, null, 2), 'utf8');
    res.json({ success: true });
  });
  app.use('/api/admin', admin);

  app.use((req, res) => req.accepts('html')
    ? res.status(404).sendFile(page('error.html'))
    : res.status(404).json({ error: 'Not Found' }));

  app.use((error, req, res, _next) => {
    const status = error.status || 500;
    if (status >= 500) console.error(error.stack);
    res.status(status).json({ error: status >= 500 ? 'Internal Server Error' : 'Bad Request' });
  });

  return app;
}

module.exports = { createApp };
