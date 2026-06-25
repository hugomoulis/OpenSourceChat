# 💬 OpenSourceChat

Lightweight, self-hosted, real-time chat. Clone, configure, start.

![Node.js](https://img.shields.io/badge/Node.js-18+-green?logo=node.js)
![WebSocket](https://img.shields.io/badge/WebSocket-real--time-blue)
![License](https://img.shields.io/badge/License-MIT-yellow)
![GDPR](https://img.shields.io/badge/GDPR-compliant-brightgreen)

---

## 🚀 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) 18+

### Windows
```
Double-click START.bat
```

### Any OS
```bash
git clone https://github.com/hugomoulis/OpenSourceChat.git
cd OpenSourceChat
npm install
npm start
```

Open `http://localhost` — done.

---

## ⚙️ What to Configure

### 1. `config.js` — Server settings

Edit this file and type `reload` in the console. No restart needed.

```js
module.exports = {
  PORT: 80,                        // Server port
  ADMIN_PASSWORD: 'changeme',      // ⚠️ CHANGE THIS — admin panel password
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

### 2. Legal pages — via admin panel

Go to `/admin` → "Legal" tab. Write your:
- **Legal Notice** — who operates the instance
- **Privacy Policy** — what data is collected (hashed IPs, messages, etc.)
- **Terms of Service** — usage rules
- **Chat Rules** — behavior expectations

Supports **Markdown** formatting. Saved in `public/legal.json`.

> ⚠️ **You must customize these texts for your instance.** Default texts are templates with placeholders like `[Name / Organization]`.

### 3. Channels — via admin panel

Go to `/admin` → "Channels" tab. Create/delete chat channels. The "General" channel cannot be deleted.

---

## 🔒 Security

| Feature | Description |
|---------|-------------|
| Admin token auth | All `/api/admin/*` require valid token |
| Session expiration | Admin token expires after 1 hour |
| Anti-bruteforce | 5 failed logins → 5 min lockout |
| Anti-flood | Max 3 WS per IP, 10 connections/min, auto-ban |
| Rate limiting | 1 msg/sec per user, violations counted |
| Input validation | Username regex, color hex only, payload size limit |
| Helmet headers | CSP, HSTS, X-Frame-Options, etc. |
| CORS | Same-origin enforcement |
| IP/FP hashing | SHA-256, never stored or exposed in clear |
| No raw data in API | Admin sees usernames only, never IPs |

---

## 🌐 Admin Panel (`/admin`)

Password-protected. Features:

| Section | Actions |
|---------|---------|
| **Users** | Online/Offline list with all known pseudos, kick, ban, warn |
| **Messages** | All messages from all channels, #channel badge, online status, moderation |
| **Bans** | Username + reason + date, one-click unban |
| **Actions** | Lock/unlock chat, clear chat, clear logs |
| **Channels** | Create/delete channels |
| **Legal** | Edit legal pages (Markdown) |

---

## 🌍 Deployment (Production)

```bash
npm install -g pm2
pm2 start launcher.js --name opensourcechat
pm2 save && pm2 startup
```

### HTTPS (Nginx)
```nginx
server {
    listen 443 ssl;
    server_name chat.yourdomain.com;
    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://127.0.0.1:80;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header X-Forwarded-For $remote_addr;
    }
}
```

---

## 🖥️ Console Commands

| Command | Description |
|---------|-------------|
| `reload` | Restart server (reloads config.js) |
| `reset` | Delete all data (messages, logs, bans, tracking) |
| `stop` | Stop the server |
| `clear` | Clear the console |
| `help` | Show commands |

---

## 📡 API Documentation

Full reference at `/admin/docs` — with FR/EN language switcher.

---

## 🌐 User Features

- Choose username (required, saved in browser)
- Multi-channel chat with real-time messages
- Settings: font size, username color (visible by everyone), disable notifications
- Browser notifications when tab is inactive
- Legal pages accessible from sidebar

---

## 📦 Project Structure

```
OpenSourceChat/
├── START.bat             # Windows launcher
├── config.js             # ⚠️ EDIT THIS — all settings
├── launcher.js           # Console with commands
├── server.js             # Server logic
├── package.json
├── public/
│   ├── index.html        # Chat UI
│   ├── script.js         # Client logic
│   ├── admin.html        # Admin panel
│   ├── admin.js          # Admin logic
│   ├── docs.html         # API docs (FR/EN)
│   ├── legal.html        # Legal standalone page
│   ├── legal.json        # ⚠️ Legal content (edit via admin)
│   ├── error.html        # 404/500
│   ├── i18n.js           # Translations
│   ├── style.css
│   └── robots.txt
├── LICENSE
└── .gitignore
```

Auto-generated at runtime (gitignored):
`logs.txt`, `connections.txt`, `history.json`, `bans.json`, `ip_tracking.json`, `channels.json`

---

## 🔐 Privacy (GDPR)

- Zero raw IP/fingerprint stored or exposed anywhere
- All identifiers hashed (SHA-256, salted)
- No cookies, no tracking, no analytics, no third-parties
- Admin moderation works without personal data
- Users notified when banned (with reason)
- Data deletable via admin panel or `reset` command

---

## 📝 License

[MIT](LICENSE) — Created by [Hugo](https://github.com/hugomoulis), 2026.
