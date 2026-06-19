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
// ║  Edit these values to customize your server                  ║
// ╚══════════════════════════════════════════════════════════════╝

const CONFIG = {
  // Server
  PORT: 3000,                      // Server port
  ADMIN_PASSWORD: 'admin123',      // Admin password

  // Messages
  MAX_HISTORY: 50,                 // Max messages kept in history
  MAX_MESSAGE_LENGTH: 500,         // Max message length (characters)
  RATE_LIMIT_MS: 1000,             // Minimum delay between 2 messages (ms)

  // Users
  MIN_USERNAME_LENGTH: 2,          // Minimum username length
  MAX_USERNAME_LENGTH: 20,         // Maximum username length

  // Moderation
  KICK_DURATION_MS: 15000,         // Kick duration in ms (15s default)

  // Security
  ADMIN_MAX_ATTEMPTS: 5,           // Max login attempts before lockout
  ADMIN_BLOCK_DURATION_MS: 300000, // Lockout duration after too many attempts (5min)

  // Server info
  SERVER_NAME: 'MtneChat',         // Display name
  VERSION: '2.2.0',                // Version
  LANG: 'fr',                      // Language: 'fr' or 'en'
};

// ═══════════════════════════════════════════════════════════════

const BASE_DIR = process.pkg ? path.dirname(process.execPath) : __dirname;

const LOG_FILE = path.join(BASE_DIR, 'logs.txt');
const CONNECTION_FILE = path.join(BASE_DIR, 'connections.txt');
const BANS_FILE = path.join(BASE_DIR, 'bans.txt');
const HISTORY_FILE = path.join(BASE_DIR, 'history.json');

function normalizeIp(raw) {
  let ip = raw?.startsWith('::ffff:') ? raw.split('::ffff:')[1] : raw || '';
  // Treat ::1 and 127.0.0.1 as the same local IP
  if (ip === '::1') ip = '127.0.0.1';
  return ip;
}

function loadBans() {
  if (!fs.existsSync(BANS_FILE)) fs.writeFileSync(BANS_FILE, '', 'utf8');
  const data = fs.readFileSync(BANS_FILE, 'utf8').trim();
  return new Set(data ? data.split(/\r?\n/).map(l => l.trim()).filter(Boolean) : []);
}

function saveBans(set) {
  fs.writeFileSync(BANS_FILE, Array.from(set).join('\n') + (set.size ? '\n' : ''), 'utf8');
}

if (!fs.existsSync(LOG_FILE)) fs.writeFileSync(LOG_FILE, '', 'utf8');
if (!fs.existsSync(CONNECTION_FILE)) fs.writeFileSync(CONNECTION_FILE, '', 'utf8');

const bans = loadBans();
const clientsInfo = new Map();
const kickedIps = new Set();
let clientIdCounter = 1;
let chatLocked = false;
let messageIdCounter = 1;

function loadHistory() {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      const data = fs.readFileSync(HISTORY_FILE, 'utf8');
      const arr = JSON.parse(data);
      if (Array.isArray(arr)) {
        arr.forEach(m => { if (!m.id) m.id = messageIdCounter++; else if (m.id >= messageIdCounter) messageIdCounter = m.id + 1; });
        return arr.slice(-CONFIG.MAX_HISTORY);
      }
    }
  } catch {}
  return [];
}

function saveHistory() {
  try { fs.writeFileSync(HISTORY_FILE, JSON.stringify(messageHistory), 'utf8'); } catch {}
}

const messageHistory = loadHistory();

const app = express();
const PUBLIC_DIR = path.join(BASE_DIR, 'public');

// === Security ===
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      fontSrc: ["'self'", "https://cdnjs.cloudflare.com"],
      connectSrc: ["'self'", "ws:", "wss:"],
      imgSrc: ["'self'", "data:"],
    }
  },
  crossOriginEmbedderPolicy: false,
}));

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

// Admin session tokens
const adminTokens = new Set();

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

// Disable cache for static files
app.use(express.static(PUBLIC_DIR, { etag: false, lastModified: false, setHeaders: (res) => { res.setHeader('Cache-Control', 'no-store'); } }));
app.use(express.json());

// === Pages ===
app.get('/admin', (_, res) => res.sendFile(path.join(PUBLIC_DIR, 'admin.html')));
app.get('/admin/docs', (_, res) => res.sendFile(path.join(PUBLIC_DIR, 'docs.html')));

// === Public API ===
app.get('/api/config', (_, res) => {
  res.json({
    serverName: CONFIG.SERVER_NAME,
    version: CONFIG.VERSION,
    lang: CONFIG.LANG,
    maxMessageLength: CONFIG.MAX_MESSAGE_LENGTH,
    minUsernameLength: CONFIG.MIN_USERNAME_LENGTH,
    maxUsernameLength: CONFIG.MAX_USERNAME_LENGTH,
    rateLimitMs: CONFIG.RATE_LIMIT_MS,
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
    adminTokens.add(token);
    res.json({ success: true, token });
  } else {
    recordLoginAttempt(ip, false);
    res.status(401).json({ success: false, error: 'Incorrect password' });
  }
});

app.get('/api/admin/clients', (_, res) => {
  const clients = [];
  clientsInfo.forEach(v => clients.push({ id: v.id, ip: v.ip, username: v.username || 'Anonymous' }));
  res.json(clients);
});

app.post('/api/admin/ban', (req, res) => {
  const { ip } = req.body;
  if (!ip) return res.status(400).json({ error: 'IP required' });
  bans.add(ip);
  saveBans(bans);
  wss.clients.forEach(c => {
    if (clientsInfo.get(c)?.ip === ip) {
      try {
        c.send(JSON.stringify({ type: 'banned', message: 'You have been banned from this server.' }));
        c.close(4003, 'Banned');
      } catch {}
      clientsInfo.delete(c);
    }
  });
  broadcastClientCount();
  res.json({ success: true, message: `IP ${ip} banned` });
});

app.post('/api/admin/unban', (req, res) => {
  const { ip } = req.body;
  if (!ip) return res.status(400).json({ error: 'IP required' });
  if (bans.delete(ip)) {
    saveBans(bans);
    res.json({ success: true, message: `IP ${ip} unbanned` });
  } else {
    res.status(404).json({ error: 'IP not found in ban list' });
  }
});

app.post('/api/admin/kick', (req, res) => {
  const { id } = req.body;
  if (!id) return res.status(400).json({ error: 'ID required' });
  let kicked = false;
  wss.clients.forEach(c => {
    if (clientsInfo.get(c)?.id === id) {
      const ip = clientsInfo.get(c)?.ip;
      try {
        c.send(JSON.stringify({ type: 'kicked', message: `You have been kicked. Reconnecting in ${CONFIG.KICK_DURATION_MS / 1000} seconds...` }));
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

app.post('/api/admin/clear-logs', (_, res) => {
  fs.writeFileSync(LOG_FILE, '', 'utf8');
  res.json({ success: true, message: 'Logs cleared' });
});

app.get('/api/admin/bans', (_, res) => {
  res.json(Array.from(bans));
});

app.post('/api/admin/clear-chat', (_, res) => {
  messageHistory.length = 0;
  saveHistory();
  broadcast({ type: 'chatCleared' });
  res.json({ success: true, message: 'Chat history cleared' });
});

app.post('/api/admin/lock', (_, res) => {
  chatLocked = true;
  broadcast({ type: 'chatLocked', locked: true });
  res.json({ success: true, message: 'Chat locked' });
});

app.post('/api/admin/unlock', (_, res) => {
  chatLocked = false;
  broadcast({ type: 'chatLocked', locked: false });
  res.json({ success: true, message: 'Chat unlocked' });
});

app.get('/api/admin/lock-status', (_, res) => {
  res.json({ locked: chatLocked });
});

app.get('/api/admin/messages', (_, res) => {
  res.json(messageHistory);
});

app.post('/api/admin/delete-message', (req, res) => {
  const { id } = req.body;
  if (!id) return res.status(400).json({ error: 'Message ID required' });
  const index = messageHistory.findIndex(m => m.id === id);
  if (index === -1) return res.status(404).json({ error: 'Message not found' });
  const deleted = messageHistory[index];
  messageHistory.splice(index, 1);
  saveHistory();
  broadcast({ type: 'messageDeleted', id, user: deleted.user });
  res.json({ success: true, message: `Message by ${deleted.user} deleted` });
});

// Send a warning/popup to a user by username
app.post('/api/admin/warn', (req, res) => {
  const { username, message } = req.body;
  if (!username || !message) return res.status(400).json({ error: 'username and message required' });
  let sent = false;
  wss.clients.forEach(c => {
    const info = clientsInfo.get(c);
    if (info && info.username === username) {
      c.send(JSON.stringify({ type: 'adminAlert', message }));
      sent = true;
    }
  });
  res.json({ success: sent, message: sent ? `Warning sent to ${username}` : 'User not found' });
});

// Ban by username (finds the IP)
app.post('/api/admin/ban-user', (req, res) => {
  const { username } = req.body;
  if (!username) return res.status(400).json({ error: 'username required' });
  let banned = false;
  let targetIp = null;
  wss.clients.forEach(c => {
    const info = clientsInfo.get(c);
    if (info && info.username === username) {
      targetIp = info.ip;
    }
  });
  if (targetIp) {
    bans.add(targetIp);
    saveBans(bans);
    wss.clients.forEach(c => {
      if (clientsInfo.get(c)?.ip === targetIp) {
        try {
          c.send(JSON.stringify({ type: 'banned', message: 'You have been banned from this server.' }));
          c.close(4003, 'Banned');
        } catch {}
        clientsInfo.delete(c);
      }
    });
    broadcastClientCount();
    banned = true;
  }
  res.json({ success: banned, message: banned ? `${username} banned (IP: ${targetIp})` : 'User not found/not connected' });
});

// Kick by username
app.post('/api/admin/kick-user', (req, res) => {
  const { username } = req.body;
  if (!username) return res.status(400).json({ error: 'username required' });
  let kicked = false;
  wss.clients.forEach(c => {
    const info = clientsInfo.get(c);
    if (info && info.username === username) {
      const ip = info.ip;
      try {
        c.send(JSON.stringify({ type: 'kicked', message: `You have been kicked. Reconnecting in ${CONFIG.KICK_DURATION_MS / 1000} seconds...` }));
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
  res.json({ success: kicked, message: kicked ? `${username} kicked` : 'User not found/not connected' });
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
  const ip = normalizeIp(req.socket.remoteAddress);
  if (bans.has(ip)) {
    ws.send(JSON.stringify({ type: 'banned', message: 'You have been banned from this server.' }));
    ws.close(1008, 'Banned');
    return;
  }
  if (kickedIps.has(ip)) {
    ws.send(JSON.stringify({ type: 'kicked', message: 'You have been kicked. Reconnecting in a few seconds...' }));
    ws.close(4002, 'Kicked');
    return;
  }

  let registered = false;
  let id = null;

  // Send current client count
  ws.send(JSON.stringify({ type: 'clientCount', count: getChatUserCount() }));

  ws.on('message', raw => {
    try {
      const msg = JSON.parse(raw);

      if (msg?.type === 'setUsername') {
        const name = (msg.user || '').trim();
        if (name.length < CONFIG.MIN_USERNAME_LENGTH || name.length > CONFIG.MAX_USERNAME_LENGTH) return;

        if (!registered) {
          id = clientIdCounter++;
          clientsInfo.set(ws, { id, ip, username: sanitize(name) });
          appendConnection(`[${new Date().toISOString()}] CONNECT #${id} ${name} IP=${ip}`);
          registered = true;

          // Send message history
          if (messageHistory.length > 0) {
            ws.send(JSON.stringify({ type: 'history', messages: messageHistory }));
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
        }
        return;
      }

      if (msg?.type === 'message') {
        if (!registered) return;
        if (chatLocked) {
          ws.send(JSON.stringify({ type: 'system', message: 'Chat is locked by an administrator.' }));
          return;
        }

        const text = (msg.text || '').trim();
        if (!text || text.length > CONFIG.MAX_MESSAGE_LENGTH) return;

        const last = ws.lastMsgTime || 0;
        const now = Date.now();
        if (now - last < CONFIG.RATE_LIMIT_MS) return;
        ws.lastMsgTime = now;

        const time = new Date().toISOString();
        const user = sanitize(msg.user || 'Anonymous');
        const sanitizedText = sanitize(text);
        const msgId = messageIdCounter++;

        const info = clientsInfo.get(ws);
        if (info) info.username = msg.user || 'Anonymous';

        appendLog(`[${time}] ${user} (IP=${ip}): ${sanitizedText}`);
        const payload = { type: 'message', id: msgId, user, text: sanitizedText, time, ip };
        messageHistory.push(payload);
        if (messageHistory.length > CONFIG.MAX_HISTORY) messageHistory.shift();
        saveHistory();
        broadcast(payload);
      }
    } catch {}
  });

  ws.on('close', () => {
    if (registered) {
      appendConnection(`[${new Date().toISOString()}] DISCONNECT #${id} IP=${ip}`);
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
  console.log('   Waiting for connections...');
  console.log('');
});

module.exports = server;
