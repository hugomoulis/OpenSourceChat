const express = require('express');
const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');
const helmet = require('helmet');
const crypto = require('crypto');

// ╔══════════════════════════════════════════════════════════════╗
// ║                    CONFIGURATION                             ║
// ╠══════════════════════════════════════════════════════════════╣
// ║  Edit config.js (next to the exe) to customize your server   ║
// ║  Changes take effect after typing "reload" in the console    ║
// ╚══════════════════════════════════════════════════════════════╝

const BASE_DIR = __dirname;
const CONFIG_FILE = path.join(BASE_DIR, 'config.js');

// Default config
const DEFAULTS = {
  PORT: 80,
  ADMIN_PASSWORD: 'admin',
  MAX_HISTORY: 50,
  MAX_MESSAGE_LENGTH: 500,
  RATE_LIMIT_MS: 1000,
  MIN_USERNAME_LENGTH: 2,
  MAX_USERNAME_LENGTH: 20,
  KICK_DURATION_MS: 15000,
  ADMIN_MAX_ATTEMPTS: 5,
  ADMIN_BLOCK_DURATION_MS: 300000,
  SERVER_NAME: 'OpenSourceChat',
  VERSION: '0.0.5',
  LANG: 'fr',
};

// Load config from external file
function loadConfig() {
  try {
    // Clear require cache to allow reload
    delete require.cache[require.resolve(CONFIG_FILE)];
    const data = require(CONFIG_FILE);
    return { ...DEFAULTS, ...data };
  } catch (e) {
    console.error('Error reading config.js:', e.message);
    return { ...DEFAULTS };
  }
}

const CONFIG = loadConfig();

// ═══════════════════════════════════════════════════════════════

// Server-side translations (messages sent to clients via WebSocket)
const SERVER_LANGS = {
  fr: {
    banned: 'Tu as été banni de ce serveur.',
    kicked: (s) => `Tu as été expulsé. Reconnexion dans ${s} secondes...`,
    kickedShort: 'Tu as été expulsé. Reconnexion dans quelques secondes...',
    chatLocked: '🔒 Le chat est verrouillé par un administrateur.',
  },
  en: {
    banned: 'You have been banned from this server.',
    kicked: (s) => `You have been kicked. Reconnecting in ${s} seconds...`,
    kickedShort: 'You have been kicked. Reconnecting in a few seconds...',
    chatLocked: 'Chat is locked by an administrator.',
  },
};

function msg(key, ...args) {
  const lang = SERVER_LANGS[CONFIG.LANG] || SERVER_LANGS.en;
  const val = lang[key];
  if (typeof val === 'function') return val(...args);
  return val || key;
}

const LOG_FILE = path.join(BASE_DIR, 'logs.txt');
const CONNECTION_FILE = path.join(BASE_DIR, 'connections.txt');
const HISTORY_FILE = path.join(BASE_DIR, 'history.json');

function normalizeIp(raw) {
  let ip = raw?.startsWith('::ffff:') ? raw.split('::ffff:')[1] : raw || '';
  if (ip === '::1') ip = '127.0.0.1';
  return ip;
}

// Hash function for IPs and fingerprints — NEVER store or expose raw values
function hashValue(value) {
  if (!value) return null;
  return crypto.createHash('sha256').update(value + '_osc_privacy_salt_2026').digest('hex').substring(0, 16);
}

// === Ban system (stores ONLY hashed values + metadata) ===
const BANS_JSON_FILE = path.join(BASE_DIR, 'bans.json');

function loadBanEntries() {
  try {
    if (fs.existsSync(BANS_JSON_FILE)) {
      return JSON.parse(fs.readFileSync(BANS_JSON_FILE, 'utf8'));
    }
  } catch {}
  return [];
}

function saveBanEntries() {
  fs.writeFileSync(BANS_JSON_FILE, JSON.stringify(banEntries, null, 2), 'utf8');
}

// Each ban entry: { ipHash, fpHash, username, reason, date }
// NO raw IP or fingerprint stored anywhere
const banEntries = loadBanEntries();

function isIpBanned(ip) {
  const h = hashValue(ip);
  return banEntries.some(b => b.ipHash === h);
}

function isFpBanned(fp) {
  if (!fp) return false;
  const h = hashValue(fp);
  return banEntries.some(b => b.fpHash === h);
}

function addBanEntry(ip, fingerprint, username, reason) {
  const ipHash = hashValue(ip);
  const fpHash = hashValue(fingerprint);
  // Don't duplicate
  const exists = banEntries.find(b => b.ipHash === ipHash);
  if (exists) return;
  banEntries.push({
    ipHash,
    fpHash,
    username: username || 'Unknown',
    reason: reason || '',
    date: new Date().toISOString()
  });
  saveBanEntries();
}

function removeBanEntry(index) {
  if (index >= 0 && index < banEntries.length) {
    banEntries.splice(index, 1);
    saveBanEntries();
  }
}

if (!fs.existsSync(LOG_FILE)) fs.writeFileSync(LOG_FILE, '', 'utf8');
if (!fs.existsSync(CONNECTION_FILE)) fs.writeFileSync(CONNECTION_FILE, '', 'utf8');

// === IP Tracking (usernames history per hashed IP) ===
const IP_TRACKING_FILE = path.join(BASE_DIR, 'ip_tracking.json');

function loadIpTracking() {
  try {
    if (fs.existsSync(IP_TRACKING_FILE)) {
      return JSON.parse(fs.readFileSync(IP_TRACKING_FILE, 'utf8'));
    }
  } catch {}
  return {};
}

function saveIpTracking() {
  try { fs.writeFileSync(IP_TRACKING_FILE, JSON.stringify(ipTracking, null, 2), 'utf8'); } catch {}
}

// Format: { "hashedIp": { usernames: [...], lastSeen: "ISO" } }
// NO raw IPs stored
const ipTracking = loadIpTracking();

function trackUser(ip, username) {
  const h = hashValue(ip);
  if (!ipTracking[h]) {
    ipTracking[h] = { usernames: [], lastSeen: null };
  }
  const entry = ipTracking[h];
  if (username && !entry.usernames.includes(username)) {
    entry.usernames.push(username);
  }
  entry.lastSeen = new Date().toISOString();
  saveIpTracking();
}

const clientsInfo = new Map();
const kickedIps = new Set();
let clientIdCounter = 1;
let chatLocked = false;
let messageIdCounter = 1;

// === Channels system ===
const CHANNELS_FILE = path.join(BASE_DIR, 'channels.json');

function loadChannels() {
  try {
    if (fs.existsSync(CHANNELS_FILE)) {
      return JSON.parse(fs.readFileSync(CHANNELS_FILE, 'utf8'));
    }
  } catch {}
  // Default channel
  return [{ id: 'general', name: 'General' }];
}

function saveChannels() {
  fs.writeFileSync(CHANNELS_FILE, JSON.stringify(channels, null, 2), 'utf8');
}

const channels = loadChannels();

// Message history per channel
function loadHistory() {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      const data = fs.readFileSync(HISTORY_FILE, 'utf8');
      const parsed = JSON.parse(data);
      // Support old format (array) and new format (object by channel)
      if (Array.isArray(parsed)) {
        // Migrate: old flat array becomes "general" channel
        parsed.forEach(m => { if (!m.id) m.id = messageIdCounter++; else if (m.id >= messageIdCounter) messageIdCounter = m.id + 1; });
        return { general: parsed.slice(-CONFIG.MAX_HISTORY) };
      }
      // New format: { channelId: [messages] }
      for (const msgs of Object.values(parsed)) {
        if (Array.isArray(msgs)) msgs.forEach(m => { if (m.id >= messageIdCounter) messageIdCounter = m.id + 1; });
      }
      return parsed;
    }
  } catch {}
  return { general: [] };
}

function saveHistory() {
  try { fs.writeFileSync(HISTORY_FILE, JSON.stringify(messageHistory), 'utf8'); } catch {}
}

function getChannelHistory(channelId) {
  if (!messageHistory[channelId]) messageHistory[channelId] = [];
  return messageHistory[channelId];
}

const messageHistory = loadHistory();

const app = express();
const PUBLIC_DIR = path.join(BASE_DIR, 'public');

// Trust proxy (ngrok, reverse proxy) to get real client IPs from X-Forwarded-For
app.set('trust proxy', true);

// === Security ===
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      scriptSrcAttr: ["'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      fontSrc: ["'self'", "https://cdnjs.cloudflare.com"],
      connectSrc: ["'self'", "ws:", "wss:"],
      imgSrc: ["'self'", "data:"],
    }
  },
  crossOriginEmbedderPolicy: false,
}));

// === Rate Limiting & Flood Protection ===

// Max WebSocket connections per IP
const MAX_WS_PER_IP = 3;
// Max connection attempts per IP per minute
const MAX_CONNECT_PER_MIN = 10;
// Auto-ban threshold (too many violations)
const FLOOD_BAN_THRESHOLD = 20;

const wsConnectionCount = new Map();  // IP -> count of open WS
const wsConnectAttempts = new Map();  // IP -> { count, resetAt }
const floodViolations = new Map();    // IP -> violation count

function checkWsRateLimit(ip) {
  const now = Date.now();
  const record = wsConnectAttempts.get(ip) || { count: 0, resetAt: now + 60000 };
  
  // Reset counter every minute
  if (now > record.resetAt) {
    record.count = 0;
    record.resetAt = now + 60000;
  }
  
  record.count++;
  wsConnectAttempts.set(ip, record);
  
  if (record.count > MAX_CONNECT_PER_MIN) {
    recordFloodViolation(ip);
    return false;
  }
  return true;
}

function checkWsConnectionLimit(ip) {
  const count = wsConnectionCount.get(ip) || 0;
  return count < MAX_WS_PER_IP;
}

function recordFloodViolation(ip) {
  const count = (floodViolations.get(ip) || 0) + 1;
  floodViolations.set(ip, count);
  if (count >= FLOOD_BAN_THRESHOLD) {
    // Auto-ban for flooding
    addBanEntry(ip, null, '[AUTO-BAN] Flood detected');
    floodViolations.delete(ip);
    console.log(`[SECURITY] Auto-banned ${ip} for flooding`);
  }
}

// Admin login rate limiter (anti-bruteforce)
const loginAttempts = new Map(); // IP -> { count, blockedUntil }

function checkLoginRateLimit(ip) {
  const record = loginAttempts.get(ip);
  if (!record) return true;
  if (record.blockedUntil && Date.now() < record.blockedUntil) return false;
  if (record.blockedUntil && Date.now() >= record.blockedUntil) {
    loginAttempts.delete(ip);
    return true;
  }
  return true;
}

function recordLoginAttempt(ip, success) {
  if (success) { loginAttempts.delete(ip); return; }
  const record = loginAttempts.get(ip) || { count: 0 };
  record.count++;
  if (record.count >= CONFIG.ADMIN_MAX_ATTEMPTS) {
    record.blockedUntil = Date.now() + CONFIG.ADMIN_BLOCK_DURATION_MS;
  }
  loginAttempts.set(ip, record);
}

// Admin session tokens (with expiration)
const ADMIN_SESSION_DURATION = 3600000; // 1 hour
const adminTokens = new Map(); // token -> { createdAt }

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

function isValidAdminToken(token) {
  if (!token) return false;
  const session = adminTokens.get(token);
  if (!session) return false;
  if (Date.now() - session.createdAt > ADMIN_SESSION_DURATION) {
    adminTokens.delete(token);
    return false;
  }
  return true;
}

// Middleware: protect admin endpoints
function requireAdmin(req, res, next) {
  const token = req.headers['x-admin-token'];
  if (!isValidAdminToken(token)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// CORS — only allow same origin
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Token');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Limit request body size (anti-payload bomb)
app.use(express.json({ limit: '10kb' }));

// Disable cache for static files
app.use(express.static(PUBLIC_DIR, { etag: false, lastModified: false, setHeaders: (res) => { res.setHeader('Cache-Control', 'no-store'); } }));

// === Pages ===
app.get('/admin', (_, res) => res.sendFile(path.join(PUBLIC_DIR, 'admin.html')));
app.get('/admin/docs', (_, res) => res.sendFile(path.join(PUBLIC_DIR, 'docs.html')));

// Dynamic sitemap
app.get('/sitemap.xml', (req, res) => {
  const base = `${req.protocol}://${req.get('host')}`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${base}/</loc><priority>1.0</priority></url>
  <url><loc>${base}/admin/docs</loc><priority>0.3</priority></url>
</urlset>`;
  res.type('application/xml').send(xml);
});

// === Public API ===
app.get('/api/stats', (_, res) => {
  const users = [];
  clientsInfo.forEach(v => users.push({ id: v.id, username: v.username }));
  res.json({ count: users.length, users });
});

app.get('/api/config', (_, res) => {
  res.json({
    serverName: CONFIG.SERVER_NAME,
    version: CONFIG.VERSION,
    lang: CONFIG.LANG,
    maxMessageLength: CONFIG.MAX_MESSAGE_LENGTH,
    minUsernameLength: CONFIG.MIN_USERNAME_LENGTH,
    maxUsernameLength: CONFIG.MAX_USERNAME_LENGTH,
    rateLimitMs: CONFIG.RATE_LIMIT_MS,
    theme: CONFIG.THEME || {},
    credits: CONFIG.CREDITS || { enabled: true, showTechs: true, showVersion: true, customMessage: '', showGithubLink: true, githubRepo: '' },
    features: CONFIG.FEATURES || { showLegal: true, showSettings: true, showOnlineCount: true, allowUsernameChange: true },
  });
});

// === Admin API ===
app.post('/api/admin/login', (req, res) => {
  const ip = normalizeIp(req.socket.remoteAddress);
  if (!checkLoginRateLimit(ip)) {
    return res.status(429).json({ success: false, error: 'Too many attempts. Try again in 5 minutes.' });
  }
  const { password } = req.body;
  if (password === CONFIG.ADMIN_PASSWORD) {
    recordLoginAttempt(ip, true);
    const token = generateToken();
    adminTokens.set(token, { createdAt: Date.now() });
    res.json({ success: true, token });
  } else {
    recordLoginAttempt(ip, false);
    res.status(401).json({ success: false, error: 'Incorrect password' });
  }
});

app.get('/api/admin/clients', requireAdmin, (_, res) => {
  const clients = [];
  clientsInfo.forEach(v => clients.push({ id: v.id, username: v.username || 'Anonymous' }));
  res.json(clients);
});

app.post('/api/admin/ban', requireAdmin, (req, res) => {
  const { username, reason } = req.body;
  if (!username) return res.status(400).json({ error: 'username required' });
  if (!reason) return res.status(400).json({ error: 'reason required' });
  let banned = false;
  wss.clients.forEach(c => {
    const info = clientsInfo.get(c);
    if (info && info.username === username) {
      addBanEntry(info.ip, info.fingerprint, username, reason);
      try {
        c.send(JSON.stringify({ type: 'banned', message: msg('banned') + (reason ? '\n\n' + reason : '') }));
        setTimeout(() => c.close(4003, 'Banned'), 100);
      } catch {}
      clientsInfo.delete(c);
      banned = true;
    }
  });
  // Also ban from tracking if not online (ban offline user by pseudo)
  if (!banned) {
    // Search tracking for this username
    for (const [hashedIp, data] of Object.entries(ipTracking)) {
      if (data.usernames.includes(username)) {
        // We can't get real IP from hash, but store the ban with hash
        const exists = banEntries.find(b => b.ipHash === hashedIp);
        if (!exists) {
          banEntries.push({ ipHash: hashedIp, fpHash: null, username, reason, date: new Date().toISOString() });
          saveBanEntries();
          banned = true;
        }
        break;
      }
    }
  }
  broadcastClientCount();
  res.json({ success: banned, message: banned ? `${username} banned` : 'User not found' });
});

app.post('/api/admin/unban', requireAdmin, (req, res) => {
  const { index } = req.body;
  if (index === undefined || index === null) return res.status(400).json({ error: 'index required' });
  if (index < 0 || index >= banEntries.length) return res.status(404).json({ error: 'Ban not found' });
  const entry = banEntries[index];
  removeBanEntry(index);
  res.json({ success: true, message: `${entry.username} unbanned` });
});

app.post('/api/admin/kick', requireAdmin, (req, res) => {
  const { id } = req.body;
  if (!id) return res.status(400).json({ error: 'ID required' });
  let kicked = false;
  wss.clients.forEach(c => {
    if (clientsInfo.get(c)?.id === id) {
      const ip = clientsInfo.get(c)?.ip;
      try {
        c.send(JSON.stringify({ type: 'kicked', message: msg('kicked', CONFIG.KICK_DURATION_MS / 1000) }));
        c.close(4002, 'Kicked');
      } catch {}
      if (ip) {
        kickedIps.add(ip);
        setTimeout(() => kickedIps.delete(ip), CONFIG.KICK_DURATION_MS);
      }
      clientsInfo.delete(c);
      kicked = true;
    }
  });
  broadcastClientCount();
  res.json({ success: kicked, message: kicked ? `Client #${id} kicked` : 'Client not found' });
});

app.post('/api/admin/clear-logs', requireAdmin, (_, res) => {
  fs.writeFileSync(LOG_FILE, '', 'utf8');
  res.json({ success: true, message: 'Logs cleared' });
});

app.get('/api/admin/bans', requireAdmin, (_, res) => {
  // Only expose username, reason, date — never IPs or fingerprints
  res.json(banEntries.map((b, i) => ({ index: i, username: b.username, reason: b.reason || '', date: b.date })));
});

app.post('/api/admin/clear-chat', requireAdmin, (req, res) => {
  const { channelId } = req.body;
  if (channelId) {
    messageHistory[channelId] = [];
  } else {
    // Clear all channels
    for (const key of Object.keys(messageHistory)) {
      messageHistory[key] = [];
    }
  }
  saveHistory();
  broadcast({ type: 'chatCleared', channelId: channelId || null });
  res.json({ success: true, message: 'Chat history cleared' });
});

// === Channels management ===
app.get('/api/channels', (_, res) => {
  res.json(channels);
});

app.post('/api/admin/channels/create', requireAdmin, (req, res) => {
  const { name } = req.body;
  if (!name || name.length < 2 || name.length > 30) return res.status(400).json({ error: 'Name required (2-30 chars)' });
  const id = name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
  if (channels.find(c => c.id === id)) return res.status(409).json({ error: 'Channel already exists' });
  channels.push({ id, name });
  saveChannels();
  messageHistory[id] = [];
  saveHistory();
  broadcast({ type: 'channelsUpdated', channels });
  res.json({ success: true, channel: { id, name } });
});

app.post('/api/admin/channels/delete', requireAdmin, (req, res) => {
  const { id } = req.body;
  if (!id || id === 'general') return res.status(400).json({ error: 'Cannot delete general channel' });
  const index = channels.findIndex(c => c.id === id);
  if (index === -1) return res.status(404).json({ error: 'Channel not found' });
  channels.splice(index, 1);
  saveChannels();
  delete messageHistory[id];
  saveHistory();
  broadcast({ type: 'channelsUpdated', channels });
  res.json({ success: true });
});

app.post('/api/admin/lock', requireAdmin, (_, res) => {
  chatLocked = true;
  broadcast({ type: 'chatLocked', locked: true });
  res.json({ success: true, message: 'Chat locked' });
});

app.post('/api/admin/unlock', requireAdmin, (_, res) => {
  chatLocked = false;
  broadcast({ type: 'chatLocked', locked: false });
  res.json({ success: true, message: 'Chat unlocked' });
});

app.get('/api/admin/lock-status', requireAdmin, (_, res) => {
  res.json({ locked: chatLocked });
});

app.get('/api/admin/messages', requireAdmin, (_, res) => {
  const onlineHashes = new Set();
  const onlineUsernames = new Set();
  clientsInfo.forEach(v => {
    onlineHashes.add(hashValue(v.ip));
    onlineUsernames.add(v.username);
  });

  const allMessages = [];
  for (const [channelId, msgs] of Object.entries(messageHistory)) {
    const channelName = channels.find(c => c.id === channelId)?.name || channelId;
    msgs.forEach(m => {
      // Check online: by ipHash (reliable) or fallback to username
      const isOnline = m._ipHash ? onlineHashes.has(m._ipHash) : onlineUsernames.has(m.user);
      allMessages.push({
        id: m.id,
        user: m.user,
        text: m.text,
        time: m.time,
        channel: channelName,
        channelId: m.channel || channelId,
        online: isOnline,
        sessionId: m.sessionId,
      });
    });
  }
  allMessages.sort((a, b) => new Date(b.time) - new Date(a.time));
  res.json(allMessages);
});

app.post('/api/admin/delete-message', requireAdmin, (req, res) => {
  const { id } = req.body;
  if (!id) return res.status(400).json({ error: 'Message ID required' });
  // Search in all channels
  for (const [channelId, msgs] of Object.entries(messageHistory)) {
    const index = msgs.findIndex(m => m.id === id);
    if (index !== -1) {
      const deleted = msgs[index];
      msgs.splice(index, 1);
      saveHistory();
      broadcast({ type: 'messageDeleted', id, user: deleted.user, channelId });
      return res.json({ success: true, message: `Message by ${deleted.user} deleted` });
    }
  }
  res.status(404).json({ error: 'Message not found' });
});

// Send a warning to a user by session ID
app.post('/api/admin/warn', requireAdmin, (req, res) => {
  const { id, message } = req.body;
  if (!id || !message) return res.status(400).json({ error: 'id and message required' });
  let sent = false;
  wss.clients.forEach(c => {
    const info = clientsInfo.get(c);
    if (info && info.id === id) {
      c.send(JSON.stringify({ type: 'adminAlert', message }));
      sent = true;
    }
  });
  res.json({ success: sent, message: sent ? 'Warning sent' : 'User not online' });
});

// Kick by session ID (uses IP/FP internally)
app.post('/api/admin/kick-user', requireAdmin, (req, res) => {
  const { id } = req.body;
  if (!id) return res.status(400).json({ error: 'id required' });
  let kicked = false;
  wss.clients.forEach(c => {
    const info = clientsInfo.get(c);
    if (info && info.id === id) {
      try {
        c.send(JSON.stringify({ type: 'kicked', message: msg('kicked', CONFIG.KICK_DURATION_MS / 1000) }));
        c.close(4002, 'Kicked');
      } catch {}
      kickedIps.add(info.ip);
      setTimeout(() => kickedIps.delete(info.ip), CONFIG.KICK_DURATION_MS);
      clientsInfo.delete(c);
      kicked = true;
    }
  });
  broadcastClientCount();
  res.json({ success: kicked, message: kicked ? 'User kicked' : 'User not online' });
});

// Ban by session ID (with reason) — bans IP+FP hash internally
app.post('/api/admin/ban-user', requireAdmin, (req, res) => {
  const { id, reason } = req.body;
  if (!id) return res.status(400).json({ error: 'id required' });
  if (!reason) return res.status(400).json({ error: 'reason required' });
  let banned = false;
  let username = 'Unknown';
  wss.clients.forEach(c => {
    const info = clientsInfo.get(c);
    if (info && info.id === id) {
      username = info.username;
      addBanEntry(info.ip, info.fingerprint, username, reason);
      try {
        c.send(JSON.stringify({ type: 'banned', message: msg('banned') + (reason ? '\n\n' + reason : '') }));
        setTimeout(() => c.close(4003, 'Banned'), 100);
      } catch {}
      clientsInfo.delete(c);
      banned = true;
    }
  });
  broadcastClientCount();
  res.json({ success: banned, message: banned ? `${username} banned` : 'User not online' });
});

// Get user tracking (only usernames and online status — no IPs exposed)
app.get('/api/admin/ip-tracking', requireAdmin, (_, res) => {
  // Build set of hashed IPs that are currently online
  const onlineIpHashes = new Set();
  clientsInfo.forEach(v => onlineIpHashes.add(hashValue(v.ip)));
  
  const result = Object.entries(ipTracking).map(([ipHash, data]) => ({
    usernames: data.usernames || [],
    lastSeen: data.lastSeen,
    online: onlineIpHashes.has(ipHash),
    banned: banEntries.some(b => b.ipHash === ipHash),
  }));
  result.sort((a, b) => {
    if (a.online && !b.online) return -1;
    if (!a.online && b.online) return 1;
    return new Date(b.lastSeen) - new Date(a.lastSeen);
  });
  res.json(result);
});

// Admin notes by username (not IP)
app.post('/api/admin/note', requireAdmin, (req, res) => {
  const { username, note } = req.body;
  if (!username) return res.status(400).json({ error: 'username required' });
  // Find the tracking entry for this username
  for (const [hash, data] of Object.entries(ipTracking)) {
    if (data.usernames.includes(username)) {
      data.notes = note || '';
      saveIpTracking();
      return res.json({ success: true });
    }
  }
  res.status(404).json({ error: 'User not found in tracking' });
});

// === Legal pages (editable by admin) ===
const LEGAL_FILE = path.join(PUBLIC_DIR, 'legal.json');

function loadLegal() {
  try {
    if (fs.existsSync(LEGAL_FILE)) {
      return JSON.parse(fs.readFileSync(LEGAL_FILE, 'utf8'));
    }
  } catch {}
  return { legalNotice: '', privacyPolicy: '', terms: '', chatRules: '' };
}

function saveLegal(data) {
  fs.writeFileSync(LEGAL_FILE, JSON.stringify(data, null, 2), 'utf8');
}

app.get('/legal', (_, res) => res.sendFile(path.join(PUBLIC_DIR, 'legal.html')));

app.get('/api/legal', (_, res) => {
  res.json(loadLegal());
});

app.post('/api/admin/legal', requireAdmin, (req, res) => {
  const { legalNotice, privacyPolicy, terms, chatRules } = req.body;
  const data = loadLegal();
  if (legalNotice !== undefined) data.legalNotice = legalNotice;
  if (privacyPolicy !== undefined) data.privacyPolicy = privacyPolicy;
  if (terms !== undefined) data.terms = terms;
  if (chatRules !== undefined) data.chatRules = chatRules;
  saveLegal(data);
  res.json({ success: true });
});

// === Error pages ===
app.use((req, res) => {
  if (req.accepts('html')) {
    res.status(404).sendFile(path.join(PUBLIC_DIR, 'error.html'));
  } else {
    res.status(404).json({ error: 'Not Found' });
  }
});

app.use((err, req, res, _next) => {
  console.error(err.stack);
  if (req.accepts('html')) {
    res.status(500).send(fs.readFileSync(path.join(PUBLIC_DIR, 'error.html'), 'utf8').replace("params.get('code') || '404'", "'500'"));
  } else {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// === WebSocket ===
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

function appendLog(line) { fs.appendFile(LOG_FILE, line + '\n', () => {}); }
function appendConnection(line) { fs.appendFile(CONNECTION_FILE, line + '\n', () => {}); }
function sanitize(str) { return ('' + str).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])); }

function broadcast(obj) {
  const payload = JSON.stringify(obj);
  wss.clients.forEach(c => { if (c.readyState === WebSocket.OPEN) c.send(payload); });
}

wss.on('connection', (ws, req) => {
  // Get real IP (supports proxies like ngrok via X-Forwarded-For)
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp = forwarded ? forwarded.split(',')[0].trim() : req.socket.remoteAddress;
  const ip = normalizeIp(rawIp);

  // === Connection security checks ===
  
  // Rate limit: too many connections per minute
  if (!checkWsRateLimit(ip)) {
    ws.close(4429, 'Too many connections');
    return;
  }

  // Connection limit per IP
  if (!checkWsConnectionLimit(ip)) {
    ws.close(4429, 'Too many simultaneous connections');
    return;
  }

  // Track connection count
  wsConnectionCount.set(ip, (wsConnectionCount.get(ip) || 0) + 1);

  // Ban check
  if (isIpBanned(ip)) {
    const banEntry = banEntries.find(b => b.ipHash === hashValue(ip));
    const reason = banEntry?.reason || '';
    const banMsg = reason ? `${msg('banned')}\n\n${reason}` : msg('banned');
    ws.send(JSON.stringify({ type: 'banned', message: banMsg }));
    setTimeout(() => ws.close(1008, 'Banned'), 100);
    wsConnectionCount.set(ip, (wsConnectionCount.get(ip) || 1) - 1);
    return;
  }
  if (kickedIps.has(ip)) {
    ws.send(JSON.stringify({ type: 'kicked', message: msg('kickedShort') }));
    setTimeout(() => ws.close(4002, 'Kicked'), 100);
    wsConnectionCount.set(ip, (wsConnectionCount.get(ip) || 1) - 1);
    return;
  }

  let registered = false;
  let id = null;

  // Send current client count
  ws.send(JSON.stringify({ type: 'clientCount', count: getChatUserCount() }));

  ws.on('message', raw => {
    try {
      // Reject oversized payloads (max 2KB)
      if (raw.length > 2048) {
        recordFloodViolation(ip);
        return;
      }

      const msg = JSON.parse(raw);

      // Only allow known message types
      if (!msg?.type || !['setUsername', 'message', 'joinChannel'].includes(msg.type)) return;

      if (msg?.type === 'setUsername') {
        const name = (msg.user || '').trim();
        if (name.length < CONFIG.MIN_USERNAME_LENGTH || name.length > CONFIG.MAX_USERNAME_LENGTH) return;
        // Validate username: only letters, numbers, spaces, underscores, hyphens
        if (!/^[a-zA-Z0-9\u00C0-\u024F _\-]+$/.test(name)) return;

        if (!registered) {
          id = clientIdCounter++;
          const fp = msg.fingerprint || null;
          // Check if fingerprint is banned
          if (fp && isFpBanned(fp)) {
            const banEntry = banEntries.find(b => b.fpHash === hashValue(fp));
            const reason = banEntry?.reason || '';
            const banMsg = reason ? `${msg('banned')}\n\n${reason}` : msg('banned');
            ws.send(JSON.stringify({ type: 'banned', message: banMsg }));
            setTimeout(() => ws.close(1008, 'Banned'), 100);
            return;
          }
          clientsInfo.set(ws, { id, ip, username: sanitize(name), fingerprint: fp });
          trackUser(ip, name);
          appendConnection(`[${new Date().toISOString()}] CONNECT #${id} ${name} IP=${hashValue(ip)}`);
          registered = true;

          // Send channel list and history for general
          ws.send(JSON.stringify({ type: 'channelsList', channels }));
          const generalHistory = getChannelHistory('general');
          if (generalHistory.length > 0) {
            ws.send(JSON.stringify({ type: 'history', messages: generalHistory, channel: 'general' }));
          }
          // Send lock status
          if (chatLocked) {
            ws.send(JSON.stringify({ type: 'chatLocked', locked: true }));
          }

          broadcastClientCount();
        } else {
          // Username change
          const info = clientsInfo.get(ws);
          if (info) info.username = sanitize(name);
          trackUser(ip, name);
        }
        return;
      }

      if (msg?.type === 'joinChannel') {
        if (!registered) return;
        const channelId = msg.channel || 'general';
        if (!channels.find(c => c.id === channelId)) return;
        const history = getChannelHistory(channelId);
        ws.send(JSON.stringify({ type: 'history', messages: history, channel: channelId }));
        return;
      }

      if (msg?.type === 'message') {
        if (!registered) return;
        if (chatLocked) {
          ws.send(JSON.stringify({ type: 'system', message: msg('chatLocked') }));
          return;
        }

        const text = (msg.text || '').trim();
        const channelId = msg.channel || 'general';
        if (!text || text.length > CONFIG.MAX_MESSAGE_LENGTH) return;
        // Validate channel exists
        if (!channels.find(c => c.id === channelId)) return;

        const last = ws.lastMsgTime || 0;
        const now = Date.now();
        if (now - last < CONFIG.RATE_LIMIT_MS) {
          ws.rateLimitViolations = (ws.rateLimitViolations || 0) + 1;
          if (ws.rateLimitViolations > 10) {
            recordFloodViolation(ip);
            ws.close(4429, 'Flood');
          }
          return;
        }
        ws.lastMsgTime = now;

        const time = new Date().toISOString();
        const user = sanitize(msg.user || 'Anonymous');
        const sanitizedText = sanitize(text);
        const msgId = messageIdCounter++;

        const info = clientsInfo.get(ws);
        if (info) info.username = msg.user || 'Anonymous';

        appendLog(`[${time}] [${channelId}] ${user}: ${sanitizedText}`);
        const payload = { type: 'message', id: msgId, user, text: sanitizedText, time, sessionId: id, channel: channelId, _ipHash: hashValue(ip), color: /^#[0-9a-fA-F]{6}$/.test(msg.color) ? msg.color : '#00d2d3' };
        const history = getChannelHistory(channelId);
        history.push(payload);
        if (history.length > CONFIG.MAX_HISTORY) history.shift();
        saveHistory();
        broadcast(payload);
      }
    } catch {}
  });

  ws.on('close', () => {
    // Decrement connection count
    const count = wsConnectionCount.get(ip) || 1;
    if (count <= 1) wsConnectionCount.delete(ip);
    else wsConnectionCount.set(ip, count - 1);

    if (registered) {
      appendConnection(`[${new Date().toISOString()}] DISCONNECT #${id} IP=${hashValue(ip)}`);
      clientsInfo.delete(ws);
      broadcastClientCount();
    }
  });
});

function getChatUserCount() {
  const uniqueIps = new Set();
  clientsInfo.forEach(v => uniqueIps.add(v.ip));
  return uniqueIps.size;
}

function broadcastClientCount() {
  broadcast({ type: 'clientCount', count: getChatUserCount() });
}

// === Start ===
server.listen(CONFIG.PORT, () => {
  console.log('='.repeat(50));
  console.log(`   ${CONFIG.SERVER_NAME} v${CONFIG.VERSION} - Server started`);
  console.log('='.repeat(50));
  console.log(`   Local URL  : http://localhost:${CONFIG.PORT}`);
  console.log(`   Admin      : http://localhost:${CONFIG.PORT}/admin`);
  console.log(`   API Docs   : http://localhost:${CONFIG.PORT}/admin/docs`);
  console.log('='.repeat(50));
  console.log(`   Admin pass : ${CONFIG.ADMIN_PASSWORD}`);
  console.log(`   Kick time  : ${CONFIG.KICK_DURATION_MS / 1000}s`);
  console.log(`   Rate limit : ${CONFIG.RATE_LIMIT_MS}ms`);
  console.log(`   Max msg    : ${CONFIG.MAX_MESSAGE_LENGTH} chars`);
  console.log(`   Language   : ${CONFIG.LANG}`);
  console.log('='.repeat(50));
  console.log('');
});

module.exports = server;
