const crypto = require('crypto');

const SESSION_MS = 3600000;

function normalizeIp(raw) {
  let ip = raw || '';
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  return ip === '::1' ? '127.0.0.1' : ip;
}

function clientIp(req, trustProxy) {
  const forwarded = req.headers['x-forwarded-for'];
  if (trustProxy && forwarded) return normalizeIp(forwarded.split(',').pop().trim());
  return normalizeIp(req.socket.remoteAddress);
}

function originAllowed(req, allowed) {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (allowed.includes(origin)) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function escapeHtml(value) {
  const map = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[<>&"']/g, c => map[c]);
}

function createAuth(config, password) {
  const digest = value => crypto.createHash('sha256').update(String(value)).digest();
  const expected = digest(password);
  const attempts = new Map();
  const tokens = new Map();

  return {
    login(ip, candidate) {
      const record = attempts.get(ip) || { count: 0, until: 0 };
      if (record.until > Date.now()) return { status: 429 };
      if (record.until) record.count = record.until = 0;
      if (typeof candidate === 'string' && crypto.timingSafeEqual(digest(candidate), expected)) {
        attempts.delete(ip);
        const token = crypto.randomBytes(32).toString('hex');
        tokens.set(token, Date.now() + SESSION_MS);
        return { status: 200, token };
      }
      record.count++;
      if (record.count >= config.ADMIN_MAX_ATTEMPTS) record.until = Date.now() + config.ADMIN_BLOCK_DURATION_MS;
      attempts.set(ip, record);
      return { status: 401 };
    },
    isValid: token => tokens.get(token) > Date.now(),
    purge() {
      const now = Date.now();
      for (const [token, expires] of tokens) if (expires <= now) tokens.delete(token);
      for (const [ip, record] of attempts) if (record.until && record.until <= now) attempts.delete(ip);
    },
  };
}

module.exports = { normalizeIp, clientIp, originAllowed, escapeHtml, createAuth };
