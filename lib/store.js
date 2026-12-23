const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MAX_TRACKED = 5000;
const MAX_NAMES_PER_ENTRY = 10;

function createStore(baseDir, config) {
  const file = name => path.join(baseDir, name);
  const report = error => { if (error) console.error('Storage error:', error.message); };

  function readJson(name, fallback) {
    try {
      return JSON.parse(fs.readFileSync(file(name), 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') report(error);
      return fallback;
    }
  }

  function writeJson(name, data) {
    try {
      fs.writeFileSync(file(name), JSON.stringify(data), 'utf8');
    } catch (error) {
      report(error);
    }
  }

  function loadSecret() {
    try {
      const existing = fs.readFileSync(file('.secret'), 'utf8').trim();
      if (existing) return existing;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    const secret = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(file('.secret'), secret, { encoding: 'utf8', mode: 0o600 });
    return secret;
  }

  const secret = loadSecret();
  const hash = value => value ? crypto.createHmac('sha256', secret).update(value).digest('hex').slice(0, 32) : null;

  const bans = readJson('bans.json', []);
  const tracking = readJson('ip_tracking.json', {});
  const channels = readJson('channels.json', [{ id: 'general', name: 'General' }]);
  const rawHistory = readJson('history.json', {});
  const history = Array.isArray(rawHistory) ? { general: rawHistory } : rawHistory;

  let nextMessageId = 1;
  for (const messages of Object.values(history)) {
    for (const message of messages) {
      if (!message.id) message.id = nextMessageId;
      nextMessageId = Math.max(nextMessageId, message.id + 1);
    }
  }

  const pending = new Map();
  function saveLater(name, data) {
    if (pending.has(name)) return;
    pending.set(name, { data, timer: setTimeout(() => flushOne(name), 500) });
  }
  function flushOne(name) {
    const item = pending.get(name);
    if (!item) return;
    clearTimeout(item.timer);
    pending.delete(name);
    writeJson(name, item.data);
  }
  function flush() {
    for (const name of [...pending.keys()]) flushOne(name);
  }

  function append(name, line) {
    fs.appendFile(file(name), line + '\n', report);
  }

  function purge() {
    const limit = Date.now() - config.LOG_RETENTION_DAYS * 86400000;
    const recent = date => new Date(date).getTime() >= limit;
    for (const name of ['logs.txt', 'connections.txt']) {
      try {
        const lines = fs.readFileSync(file(name), 'utf8').split('\n');
        const kept = lines.filter(line => recent(line.slice(1, 25)));
        fs.writeFileSync(file(name), kept.length ? kept.join('\n') + '\n' : '', 'utf8');
      } catch (error) {
        if (error.code !== 'ENOENT') report(error);
      }
    }
    for (const key of Object.keys(history)) history[key] = history[key].filter(m => recent(m.time));
    for (const [key, entry] of Object.entries(tracking)) if (!recent(entry.lastSeen)) delete tracking[key];
    saveLater('history.json', history);
    saveLater('ip_tracking.json', tracking);
  }

  function track(ip, username) {
    const key = hash(ip);
    if (!tracking[key]) {
      const keys = Object.keys(tracking);
      if (keys.length >= MAX_TRACKED) delete tracking[keys[0]];
      tracking[key] = { usernames: [], lastSeen: null };
    }
    const entry = tracking[key];
    if (!entry.usernames.includes(username)) entry.usernames = [...entry.usernames, username].slice(-MAX_NAMES_PER_ENTRY);
    entry.lastSeen = new Date().toISOString();
    saveLater('ip_tracking.json', tracking);
  }

  function addBan({ ipHash, fpHash = null, username = 'Unknown', reason = '' }) {
    if (bans.some(ban => ban.ipHash === ipHash && ban.fpHash === fpHash)) return;
    bans.push({ ipHash, fpHash, username, reason, date: new Date().toISOString() });
    writeJson('bans.json', bans);
  }

  function removeBan(index) {
    const [removed] = bans.splice(index, 1);
    writeJson('bans.json', bans);
    return removed;
  }

  function reset() {
    bans.length = 0;
    for (const key of Object.keys(tracking)) delete tracking[key];
    for (const key of Object.keys(history)) delete history[key];
    for (const [name, data] of [['bans.json', bans], ['ip_tracking.json', tracking], ['history.json', history]]) {
      saveLater(name, data);
    }
    flush();
    for (const name of ['logs.txt', 'connections.txt']) fs.writeFileSync(file(name), '', 'utf8');
  }

  return {
    hash, bans, tracking, channels, history, append, purge, track, addBan, removeBan, reset, flush,
    nextId: () => nextMessageId++,
    channelHistory: id => history[id] || (history[id] = []),
    saveHistory: () => saveLater('history.json', history),
    saveTracking: () => saveLater('ip_tracking.json', tracking),
    saveChannels: () => writeJson('channels.json', channels),
  };
}

module.exports = { createStore };
