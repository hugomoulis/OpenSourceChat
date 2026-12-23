const path = require('path');

const DEFAULTS = {
  PORT: 80,
  TRUST_PROXY: false,
  ALLOWED_ORIGINS: [],
  MAX_HISTORY: 50,
  MAX_MESSAGE_LENGTH: 500,
  RATE_LIMIT_MS: 1000,
  MIN_USERNAME_LENGTH: 2,
  MAX_USERNAME_LENGTH: 20,
  KICK_DURATION_MS: 15000,
  ADMIN_MAX_ATTEMPTS: 5,
  ADMIN_BLOCK_DURATION_MS: 300000,
  LOG_RETENTION_DAYS: 30,
  SERVER_NAME: 'OpenSourceChat',
  VERSION: '0.0.5',
  LANG: 'fr',
};

function loadConfig(baseDir) {
  const file = path.join(baseDir, 'config.js');
  try {
    delete require.cache[require.resolve(file)];
    return { ...DEFAULTS, ...require(file) };
  } catch (error) {
    console.error('Error reading config.js:', error.message);
    return { ...DEFAULTS };
  }
}

module.exports = { loadConfig };
