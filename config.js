// ╔══════════════════════════════════════════════════════════════╗
// ║              OpenSourceChat — Configuration                  ║
// ╠══════════════════════════════════════════════════════════════╣
// ║  Edit this file and type "reload" in the console to apply.   ║
// ║  No need to rebuild anything.                                ║
// ╚══════════════════════════════════════════════════════════════╝

module.exports = {

  // The admin password is asked in the console at every start.
  // ─── Server ────────────────────────────────────────────────
  PORT: parseInt(process.env.PORT) || 80,

  TRUST_PROXY: false,              // true only behind your own reverse proxy (Nginx...)
  ALLOWED_ORIGINS: [],             // Extra origins allowed to open the chat, e.g. 'https://chat.example.com'

  // ─── Messages ──────────────────────────────────────────────
  MAX_HISTORY: 50,                 // Messages kept in memory & history.json
  MAX_MESSAGE_LENGTH: 500,         // Max characters per message
  RATE_LIMIT_MS: 1000,             // Min delay between 2 messages (ms)

  // ─── Users ─────────────────────────────────────────────────
  MIN_USERNAME_LENGTH: 2,          // Min username length
  MAX_USERNAME_LENGTH: 20,         // Max username length

  // ─── Moderation ────────────────────────────────────────────
  KICK_DURATION_MS: 15000,         // Kick duration (ms). 15000 = 15 seconds

  // ─── Security ──────────────────────────────────────────────
  ADMIN_MAX_ATTEMPTS: 5,           // Failed login attempts before lockout
  ADMIN_BLOCK_DURATION_MS: 300000, // Lockout duration (ms). 300000 = 5 minutes

  LOG_RETENTION_DAYS: 30,          // Logs, history and IP tracking older than this are deleted

  // ─── Display ───────────────────────────────────────────────
  SERVER_NAME: 'OpenSourceChat',   // Name displayed in the UI
  VERSION: '0.0.5',                // Version (shown in credits & docs)
  LANG: 'fr',                      // Language: 'fr' or 'en'

  // ─── Appearance / Theme ────────────────────────────────────
  // Change colors to customize the look. Use any CSS color value.
  THEME: {
    primary: '#6c5ce7',            // Buttons, active elements
    primaryDark: '#5a4bd1',        // Button hover
    accent: '#00d2d3',             // Highlights, links, username colors
    bgDark: '#1a1a2e',            // Main background
    bgSidebar: '#16213e',          // Sidebar background
    bgMain: '#0f3460',             // Chat area background
    bgCard: '#1a1a2e',             // Cards, modals
    text: '#e0e0e0',               // Main text color
    textMuted: '#a0a0b0',          // Secondary text
    danger: '#ff6b6b',             // Ban, delete, errors
    success: '#51cf66',            // Online, success
    border: 'rgba(255, 255, 255, 0.08)', // Border color
  },

  // ─── Credits page ──────────────────────────────────────────
  CREDITS: {
    enabled: true,                 // Show credits tab (true/false)
    showTechs: true,               // Show technology badges
    showVersion: true,             // Show version number
    customMessage: '',             // Custom message below credits (leave empty to hide)
    showGithubLink: true,          // Show link to the GitHub repo
    githubRepo: 'https://github.com/hugomoulis/OpenSourceChat', // Repo URL
  },

  // ─── Features toggle ───────────────────────────────────────
  FEATURES: {
    showLegal: true,               // Show legal tab in sidebar
    showSettings: true,            // Show settings tab in sidebar
    showOnlineCount: true,         // Show online counter in sidebar
    allowUsernameChange: true,     // Allow users to change their username
  },

};
