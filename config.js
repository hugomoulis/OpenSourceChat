// ╔══════════════════════════════════════════════════════════════╗
// ║              OpenChat — Configuration                        ║
// ╠══════════════════════════════════════════════════════════════╣
// ║  Edit this file and type "reload" in the console to apply.   ║
// ║  No need to rebuild the exe.                                 ║
// ╚══════════════════════════════════════════════════════════════╝

module.exports = {

  // ─── Server ────────────────────────────────────────────────
  PORT: 80,                        // Server port (80 = HTTP default, needs admin rights)
  ADMIN_PASSWORD: 'admin',         // Password for the /admin panel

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

  // ─── Display ───────────────────────────────────────────────
  SERVER_NAME: 'OpenChat',         // Name displayed in the UI
  VERSION: '0.0.5',                // Version (shown in credits & docs)
  LANG: 'fr',                      // Language: 'fr' or 'en'

};
