<table>
  <tr>
    <td>
      <h1>OpenSourceChat</h1>
    </td>
    <td align="right" valign="middle">
      <a href="README.md">🇬🇧 English</a> |
      <a href="README.fr.md">🇫🇷 Français</a>
    </td>
  </tr>
</table>

Lightweight, self-hosted, real-time chat. Requires Node.js 20+.

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Self-hosted](https://img.shields.io/badge/Self--hosted-Yes-success)](#deployment-production)
[![Real-time](https://img.shields.io/badge/Chat-Real--time-6c5ce7)](#user-features)

---

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) 20+

### Windows

Double-click `START.bat`.

### Any OS

```bash
git clone https://github.com/hugomoulis/OpenSourceChat.git
cd OpenSourceChat
npm install
npm start
```

The console asks for the admin password at every start and every `reload` (8 characters minimum). Then open `http://localhost`.

Run the tests with:

```bash
npm test
```

## Configuration

### 1. `config.js`: server settings

Edit this file, then type `reload` in the console.

```js
module.exports = {
  PORT: 80,                        // Server port
  TRUST_PROXY: false,              // true only behind your own reverse proxy
  ALLOWED_ORIGINS: [],             // Extra allowed origins
  LOG_RETENTION_DAYS: 30,          // Data older than this is deleted
  SERVER_NAME: 'My Chat',          // Name shown everywhere in the UI
  LANG: 'fr',                      // 'fr' or 'en'
  VERSION: '1.0.0',                // Shown in credits

  // Limits
  MAX_HISTORY: 50,                 // Messages kept per channel
  MAX_MESSAGE_LENGTH: 500,         // Max chars per message
  RATE_LIMIT_MS: 1000,             // Cooldown between messages (ms)
  MIN_USERNAME_LENGTH: 2,
  MAX_USERNAME_LENGTH: 20,
  KICK_DURATION_MS: 15000,         // 15 seconds

  // Security
  ADMIN_MAX_ATTEMPTS: 5,           // Login attempts before lockout
  ADMIN_BLOCK_DURATION_MS: 300000, // 5 min lockout

  // Theme (CSS colors)
  THEME: {
    primary: '#6c5ce7',
    accent: '#00d2d3',
    bgDark: '#1a1a2e',
    bgSidebar: '#16213e',
    bgMain: '#0f3460',
    bgCard: '#1a1a2e',
    text: '#e0e0e0',
    textMuted: '#a0a0b0',
    danger: '#ff6b6b',
    success: '#51cf66',
    border: 'rgba(255, 255, 255, 0.08)',
  },

  // Feature toggles
  CREDITS: { enabled: true, showTechs: true, showVersion: true, showGithubLink: true, githubRepo: '...' },
  FEATURES: { showLegal: true, showSettings: true, showOnlineCount: true, allowUsernameChange: true },
};
```

### 2. Legal pages (admin panel)

Go to `/admin` → **Legal** tab. Write your:

- **Legal Notice**: who operates the instance
- **Privacy Policy**: what data is collected (hashed IPs, messages, etc.)
- **Terms of Service**: usage rules
- **Chat Rules**: behavior expectations

Supports **Markdown** formatting. Saved in `public/legal.json`.

> Customize these texts for your instance. Default texts are templates with placeholders like `[Name / Organization]`.

### 3. Channels (admin panel)

Go to `/admin` → **Channels** tab. Create or delete chat channels. The **General** channel cannot be deleted.

## Security

| Feature | Description |
|---------|-------------|
| Admin password | Asked in the console at each start, never written to disk |
| Admin token auth | All `/api/admin/*` routes except login require a token, valid for 1 hour |
| Anti-bruteforce | 5 failed logins, then a 5-minute lockout |
| Anti-flood | Per-IP connection limits, per-connection frame limit, auto-ban |
| Input validation | Username pattern, color format, 2 KB message frames |
| Headers | Content Security Policy, HSTS (effective over HTTPS), X-Frame-Options |
| Origin check | WebSocket connections from other web origins are refused |
| IP hashing | HMAC-SHA256 with a secret generated in `.secret` (keep it private) |

`X-Forwarded-For` is ignored unless `TRUST_PROXY` is `true`.

## Admin Panel (`/admin`)

Password-protected. Features:

| Section | Actions |
|---------|---------|
| **Users** | Online/Offline list with all known usernames, kick, ban, warn |
| **Messages** | All messages from all channels, channel badge, online status, moderation |
| **Bans** | Username + reason + date, one-click unban |
| **Actions** | Lock/unlock chat, clear chat, clear logs |
| **Channels** | Create/delete channels |
| **Legal** | Edit legal pages (Markdown) |

## Deployment (Production)

```bash
npm install -g pm2
ADMIN_PASSWORD="a-long-password" pm2 start server.js --name opensourcechat
pm2 startup
```

Without an interactive console, the password is read from the `ADMIN_PASSWORD` environment variable. Avoid `pm2 save`, which would write it to disk.

### HTTPS (Nginx)

Set `TRUST_PROXY: true` in `config.js`, and keep the Node port closed to the outside.

```nginx
server {
    listen 443 ssl;
    server_name chat.yourdomain.com;
    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://127.0.0.1:80;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection "upgrade";
        proxy_set_header X-Forwarded-For $remote_addr;
    }
}
```

## Console Commands

| Command | Description |
|---------|-------------|
| `reload` | Restart server (reloads `config.js`) |
| `reset` | Delete all data (messages, logs, bans, tracking) |
| `stop` | Stop the server |
| `clear` | Clear the console |
| `help` | Show commands |

## API Documentation

Full reference at `/admin/docs`, with a FR/EN language switcher.

## User Features

- Choose a username (required, saved in the browser)
- Multi-channel chat with real-time messages
- Settings: font size, username color (visible to everyone), disable notifications
- Browser notifications when the tab is inactive
- Legal pages accessible from the sidebar

## Project Structure

```text
OpenSourceChat/
├── START.bat             # Windows launcher
├── config.js             # EDIT THIS: all settings
├── launcher.js           # Console with commands
├── server.js             # Server entry point
├── lib/                  # Chat, routes, storage, security
├── test/                 # Automated tests
├── package.json
├── public/
│   ├── index.html        # Chat UI
│   ├── script.js         # Client logic
│   ├── admin.html        # Admin panel
│   ├── admin.js          # Admin logic
│   ├── docs.html         # API docs (FR/EN)
│   ├── legal.json        # Legal content (edit via admin)
│   ├── error.html        # 404/500
│   ├── i18n.js           # Translations
│   └── style.css
├── LICENSE
└── .gitignore
```

Auto-generated at runtime (gitignored):

`logs.txt`, `connections.txt`, `history.json`, `bans.json`, `ip_tracking.json`, `channels.json`, `.secret`

## Privacy

- IP addresses and fingerprints are stored only as keyed hashes (pseudonymised data, still personal data under GDPR)
- No cookies, analytics or third-party requests; libraries are served by your instance
- Settings, username and a random fingerprint are kept in the browser's local storage
- Messages, logs and tracking are deleted after `LOG_RETENTION_DAYS`; bans are kept until removed

## License

[MIT](LICENSE), created by [Hugo](https://github.com/hugomoulis), 2026.
