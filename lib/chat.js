const WebSocket = require('ws');
const { clientIp, originAllowed, escapeHtml } = require('./security');

const MAX_CLIENTS = 500;
const MAX_WS_PER_IP = 3;
const MAX_CONNECT_PER_MIN = 10;
const FLOOD_BAN_THRESHOLD = 20;
const FRAMES_PER_WINDOW = 30;
const WINDOW_MS = 10000;
const RENAME_DELAY_MS = 5000;
const USERNAME_PATTERN = /^[a-zA-Z0-9\u00C0-\u024F _-]+$/;

const TEXTS = {
  fr: {
    banned: 'Tu as été banni de ce serveur.',
    kicked: s => `Tu as été expulsé. Reconnexion dans ${s} secondes...`,
    chatLocked: '🔒 Le chat est verrouillé par un administrateur.',
  },
  en: {
    banned: 'You have been banned from this server.',
    kicked: s => `You have been kicked. Reconnecting in ${s} seconds...`,
    chatLocked: 'Chat is locked by an administrator.',
  },
};

function createChat(server, config, store) {
  const texts = TEXTS[config.LANG] || TEXTS.en;
  const clients = new Map();
  const perIp = new Map();
  const connects = new Map();
  const violations = new Map();
  const kicked = new Map();
  const state = { locked: false };
  let nextClientId = 1;

  const wss = new WebSocket.Server({
    server,
    maxPayload: 4096,
    verifyClient: ({ req }) => originAllowed(req, config.ALLOWED_ORIGINS),
  });
  wss.on('error', () => {});

  const send = (ws, data) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); };
  const broadcast = data => wss.clients.forEach(ws => send(ws, data));
  const onlineCount = () => new Set([...clients.values()].map(info => info.ip)).size;
  const broadcastCount = () => broadcast({ type: 'clientCount', count: onlineCount() });
  const publicMessage = ({ _ipHash, ...message }) => message;
  const sendHistory = (ws, channel) => send(ws, { type: 'history', channel, messages: store.channelHistory(channel).map(publicMessage) });

  function sendBan(ws, reason) {
    send(ws, { type: 'banned', message: reason ? `${texts.banned}\n\n${reason}` : texts.banned });
    setTimeout(() => ws.close(4003, 'Banned'), 100);
  }

  function sendKick(ws, seconds) {
    send(ws, { type: 'kicked', seconds, message: texts.kicked(seconds) });
    setTimeout(() => ws.close(4002, 'Kicked'), 100);
  }

  function violation(ip) {
    const count = (violations.get(ip) || 0) + 1;
    violations.set(ip, count);
    if (count < FLOOD_BAN_THRESHOLD) return;
    violations.delete(ip);
    store.addBan({ ipHash: store.hash(ip), username: '[AUTO-BAN] Flood detected' });
    console.log('[SECURITY] A client was auto-banned for flooding');
  }

  function register(ws, session, msg, name) {
    const fingerprint = typeof msg.fingerprint === 'string' ? msg.fingerprint.slice(0, 64) : null;
    const fpHash = store.hash(fingerprint);
    const ban = fpHash && store.bans.find(b => b.fpHash === fpHash);
    if (ban) return sendBan(ws, ban.reason);
    session.id = nextClientId++;
    session.renamedAt = Date.now();
    clients.set(ws, { id: session.id, ip: session.ip, username: name, fingerprint });
    store.track(session.ip, name);
    store.append('connections.txt', `[${new Date().toISOString()}] CONNECT #${session.id} ${name} IP=${store.hash(session.ip)}`);
    send(ws, { type: 'channelsList', channels: store.channels });
    sendHistory(ws, 'general');
    if (state.locked) send(ws, { type: 'chatLocked', locked: true });
    broadcastCount();
  }

  function setUsername(ws, session, msg) {
    const name = typeof msg.user === 'string' ? msg.user.trim() : '';
    const valid = name.length >= config.MIN_USERNAME_LENGTH && name.length <= config.MAX_USERNAME_LENGTH && USERNAME_PATTERN.test(name);
    if (!valid) return send(ws, { type: 'usernameRejected' });
    const info = clients.get(ws);
    if (!info) return session.id ? undefined : register(ws, session, msg, name);
    if (info.username === name) return;
    if (Date.now() - session.renamedAt < RENAME_DELAY_MS) return send(ws, { type: 'usernameRejected', current: info.username });
    session.renamedAt = Date.now();
    info.username = name;
    store.track(session.ip, name);
  }

  function chatMessage(ws, session, msg) {
    const info = clients.get(ws);
    if (!info) return;
    if (state.locked) return send(ws, { type: 'system', message: texts.chatLocked });
    const text = typeof msg.text === 'string' ? msg.text.trim() : '';
    const channel = msg.channel || 'general';
    if (!text || text.length > config.MAX_MESSAGE_LENGTH) return;
    if (!store.channels.some(c => c.id === channel)) return;

    const now = Date.now();
    if (now - session.lastMessage < config.RATE_LIMIT_MS) {
      if (now - session.lastViolation > WINDOW_MS) session.violations = 0;
      session.lastViolation = now;
      if (++session.violations > 10) {
        violation(session.ip);
        ws.close(4429, 'Flood');
      }
      return;
    }
    session.lastMessage = now;

    const message = {
      type: 'message',
      id: store.nextId(),
      user: escapeHtml(info.username),
      text: escapeHtml(text),
      time: new Date(now).toISOString(),
      sessionId: info.id,
      channel,
      color: typeof msg.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(msg.color) ? msg.color : '#00d2d3',
    };
    store.append('logs.txt', `[${message.time}] [${channel}] ${message.user}: ${message.text}`);
    const history = store.channelHistory(channel);
    history.push({ ...message, _ipHash: store.hash(session.ip) });
    if (history.length > config.MAX_HISTORY) history.splice(0, history.length - config.MAX_HISTORY);
    store.saveHistory();
    broadcast(message);
  }

  wss.on('connection', (ws, req) => {
    ws.on('error', () => ws.terminate());

    const ip = clientIp(req, config.TRUST_PROXY);
    const now = Date.now();
    const rate = connects.get(ip);
    const record = rate && rate.resetAt > now ? rate : { count: 0, resetAt: now + 60000 };
    connects.set(ip, record);
    if (++record.count > MAX_CONNECT_PER_MIN) {
      violation(ip);
      return ws.close(4429, 'Too many connections');
    }
    if (wss.clients.size > MAX_CLIENTS || (perIp.get(ip) || 0) >= MAX_WS_PER_IP) return ws.close(4429, 'Too many simultaneous connections');
    const ban = store.bans.find(b => b.ipHash === store.hash(ip));
    if (ban) return sendBan(ws, ban.reason);
    if (kicked.get(ip) > now) return sendKick(ws, Math.ceil((kicked.get(ip) - now) / 1000));

    perIp.set(ip, (perIp.get(ip) || 0) + 1);
    const session = { ip, id: null, frames: 0, windowStart: now, lastMessage: 0, lastViolation: 0, violations: 0, renamedAt: 0 };
    send(ws, { type: 'clientCount', count: onlineCount() });

    ws.on('message', raw => {
      const time = Date.now();
      if (time - session.windowStart > WINDOW_MS) {
        session.windowStart = time;
        session.frames = 0;
      }
      if (++session.frames > FRAMES_PER_WINDOW) {
        violation(ip);
        return ws.close(4429, 'Flood');
      }
      if (raw.length > 2048) return violation(ip);
      try {
        const msg = JSON.parse(raw);
        if (msg?.type === 'setUsername') setUsername(ws, session, msg);
        else if (msg?.type === 'message') chatMessage(ws, session, msg);
        else if (msg?.type === 'joinChannel' && clients.has(ws) && store.channels.some(c => c.id === msg.channel)) sendHistory(ws, msg.channel);
      } catch (error) {
        if (!(error instanceof SyntaxError)) console.error('WebSocket message error:', error.message);
      }
    });

    ws.on('close', () => {
      const count = perIp.get(ip) - 1;
      if (count > 0) perIp.set(ip, count);
      else perIp.delete(ip);
      if (!session.id) return;
      store.append('connections.txt', `[${new Date().toISOString()}] DISCONNECT #${session.id} IP=${store.hash(ip)}`);
      clients.delete(ws);
      broadcastCount();
    });
  });

  const find = predicate => [...clients].filter(([, info]) => predicate(info));

  return {
    state,
    broadcast,
    clients: () => [...clients.values()],
    warn(id, message) {
      const targets = find(info => info.id === id);
      targets.forEach(([ws]) => send(ws, { type: 'adminAlert', message }));
      return targets.length > 0;
    },
    kick(id) {
      const targets = find(info => info.id === id);
      for (const [ws, info] of targets) {
        kicked.set(info.ip, Date.now() + config.KICK_DURATION_MS);
        clients.delete(ws);
        sendKick(ws, config.KICK_DURATION_MS / 1000);
      }
      broadcastCount();
      return targets.length > 0;
    },
    ban(predicate, reason) {
      const targets = find(predicate);
      for (const [ws, info] of targets) {
        store.addBan({ ipHash: store.hash(info.ip), fpHash: store.hash(info.fingerprint), username: info.username, reason });
        clients.delete(ws);
        sendBan(ws, reason);
      }
      broadcastCount();
      return targets.length > 0;
    },
    purge() {
      const now = Date.now();
      for (const [ip, record] of connects) if (record.resetAt <= now) connects.delete(ip);
      for (const [ip, until] of kicked) if (until <= now) kicked.delete(ip);
      violations.clear();
    },
    close() {
      wss.clients.forEach(ws => ws.terminate());
      wss.close();
    },
  };
}

module.exports = { createChat };
