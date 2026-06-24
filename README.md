# 💬 OpenSourceChat

Lightweight, self-hosted, real-time chat application. Clone, `START.bat`, done.

![Node.js](https://img.shields.io/badge/Node.js-18+-green?logo=node.js)
![WebSocket](https://img.shields.io/badge/WebSocket-real--time-blue)
![License](https://img.shields.io/badge/License-MIT-yellow)
![GDPR](https://img.shields.io/badge/GDPR-compliant-brightgreen)

---

## 🚀 Features

### Chat
- Real-time messaging via WebSocket
- Persistent message history (survives server restarts)
- Username required on first visit (saved in browser)
- Change username anytime from Settings
- Rate limiting per user

### Admin Panel (`/admin`)
- Password-protected with anti-bruteforce (lockout after failed attempts)
- **Users**: online/offline tracking, all pseudos per identity, kick, ban, warn
- **Messages**: real-time moderation, delete individual messages, kick/ban/warn per message author
- **Bans**: unified list (username + reason + date), one-click unban
- **Actions**: lock/unlock chat, clear chat history, clear server logs
- **Legal**: edit legal pages (Markdown supported) — mentions, privacy, ToS, chat rules

### Security & Privacy (GDPR)
- **Zero raw IP/fingerprint exposure** — everything is hashed (SHA-256) internally
- No IP or fingerprint visible in API, admin panel, logs, or storage files
- Admin actions work via session ID, not personal data
- Helmet security headers (CSP, HSTS, X-Frame-Options, etc.)
- Anti-flood: max connections per IP, rate limiting, auto-ban on abuse
- Ban system: hashed IP + hashed fingerprint (survives VPN/IP changes)
- No cookies, no third-party tracking, no analytics

### Customization
- **External config** (`config.js`) — edit and `reload`, no restart needed
- **Full theming** — change all colors via config
- **Feature toggles** — enable/disable credits, legal, settings, online counter
- **i18n** — French and English, switchable in config
- **Legal pages** — editable via admin panel, Markdown support
- **Server name** — displayed everywhere, one config change

### Deployment
- **Windows**: double-click `START.bat`
- **Linux/macOS**: `npm start`
- **Server**: pm2, Docker, Nginx reverse proxy supported
- **Proxy support**: real IPs through ngrok/Cloudflare/Nginx (`X-Forwarded-For`)

---

## 🖥️ Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) 18+

### Windows
1. Clone or download this repo
2. Double-click **`START.bat`**
3. Open `http://localhost` in your browser

### Any OS
```bash
git clone https://github.com/hugomoulis/OpenSourceChat.git
cd OpenSourceChat
npm install
npm start
```

---

## ⚙️ Configuration

Edit **`config.js`** — type `reload` in the console to apply instantly.

```js
module.exports = {
  // Server
  PORT: 80,
  ADMIN_PASSWORD: 'admin',

  // Messages
  MAX_HISTORY: 50,
  MAX_MESSAGE_LENGTH: 500,
  RATE_LIMIT_MS: 1000,

  // Users
  MIN_USERNAME_LENGTH: 2,
  MAX_USERNAME_LENGTH: 20,

  // Moderation
  KICK_DURATION_MS: 15000,

  // Security
  ADMIN_MAX_ATTEMPTS: 5,
  ADMIN_BLOCK_DURATION_MS: 300000,

  // Display
  SERVER_NAME: 'OpenSourceChat',
  VERSION: '0.0.5',
  LANG: 'fr',  // 'fr' or 'en'

  // Theme (CSS colors)
  THEME: {
    primary: '#6c5ce7',
    accent: '#00d2d3',
    bgDark: '#1a1a2e',
    bgSidebar: '#16213e',
    bgMain: '#0f3460',
    // ... see config.js for all options
  },

  // Credits page
  CREDITS: {
    enabled: true,
    showTechs: true,
    showVersion: true,
    showGithubLink: true,
    githubRepo: 'https://github.com/hugomoulis/OpenSourceChat',
    customMessage: '',
  },

  // Feature toggles
  FEATURES: {
    showLegal: true,
    showSettings: true,
    showOnlineCount: true,
    allowUsernameChange: true,
  },
};
```

---

## 🌐 Pages

| URL | Description | Access |
|-----|-------------|--------|
| `/` | Chat | Public |
| `/admin` | Admin panel | Password |
| `/admin/docs` | API documentation (FR/EN) | Public |
| `/legal` | Legal pages (standalone) | Public |
| `/sitemap.xml` | Dynamic sitemap | Public |
| `/robots.txt` | SEO robots file | Public |

---

## 🖥️ Console Commands

| Command | Description |
|---------|-------------|
| `reload` | Restart server (reloads config) |
| `stop` | Stop the server |
| `clear` | Clear the console |
| `help` | Show commands |

---

## 🌍 Deployment (Server)

```bash
git clone https://github.com/hugomoulis/OpenSourceChat.git
cd OpenSourceChat
npm install
npm install -g pm2
pm2 start launcher.js --name opensourcechat
pm2 save && pm2 startup
```

### HTTPS with Nginx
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

## 📦 Project Structure

```
OpenSourceChat/
├── START.bat             # Double-click to start (Windows)
├── config.js             # All configuration (edit this!)
├── launcher.js           # Launcher with interactive console
├── server.js             # Server (Express + WebSocket + Helmet)
├── package.json          # Dependencies
├── public/               # Web files
│   ├── index.html        # Chat page
│   ├── script.js         # Chat client logic
│   ├── admin.html        # Admin panel
│   ├── admin.js          # Admin client logic
│   ├── docs.html         # API docs (FR/EN)
│   ├── legal.html        # Legal pages (standalone)
│   ├── legal.json        # Legal content (editable via admin)
│   ├── error.html        # 404/500 pages
│   ├── i18n.js           # Translations (fr/en)
│   ├── style.css         # Styles
│   ├── robots.txt        # SEO
│   └── sitemap.xml       # (dynamic, served by server)
├── LICENSE               # MIT
└── .gitignore
```

Runtime data (auto-generated, gitignored):
- `logs.txt`, `connections.txt`, `history.json`, `bans.json`, `ip_tracking.json`

---

## 🔒 Privacy & GDPR

- No raw IP or fingerprint is ever stored or exposed
- All identifiers are hashed (SHA-256, salted)
- No third-party services, no tracking, no cookies
- Admin moderation works without seeing personal data
- Users can request data deletion (admin clears via panel)
- Legal pages editable by instance administrator

---

## 📡 API Documentation

Full interactive reference at `/admin/docs` with FR/EN switcher.

---

## 📝 Legal Pages

Editable via the admin panel (section "Legal"). Supports Markdown formatting.
- Legal Notice
- Privacy Policy
- Terms of Service
- Chat Rules

Template texts are provided — **customize them for your instance**.

---

## 📝 License

[MIT](LICENSE) — Created by [Hugo](https://github.com/hugomoulis), 2026.
