# 💬 MtneChat

Lightweight, self-hosted real-time chat application. A single `.exe` is all you need to run the server.

![Node.js](https://img.shields.io/badge/Node.js-18+-green?logo=node.js)
![WebSocket](https://img.shields.io/badge/WebSocket-real--time-blue)
![Platform](https://img.shields.io/badge/Platform-Windows-lightgrey?logo=windows)

---

## 🚀 Features

- **Real-time chat** via WebSocket
- **Persistent history** — messages survive server restarts (last 50 stored in `history.json`)
- **Username required** — prompted on first visit, saved in browser localStorage
- **Change username** anytime from the Settings page
- **Admin panel** at `/admin` (password-protected)
  - View connected users (username + IP)
  - Kick (temporary disconnect, configurable duration)
  - Ban / Unban by IP or username
  - View all messages with moderation buttons (kick, ban, warn, delete)
  - Send admin warnings/popups to specific users
  - Lock/Unlock chat (prevents all messages)
  - Clear chat history (broadcasts to all clients)
  - Clear server logs
- **Real-time sync** — delete, clear, lock actions update all connected clients instantly
- **i18n** — full French and English translations, switchable in config
- **Anti-bruteforce** — admin login blocked after 5 failed attempts (5 min lockout)
- **Security headers** — Helmet (CSP, HSTS, X-Frame-Options, etc.)
- **Custom error pages** — styled 404/500 pages
- **API documentation** at `/admin/docs`
- **Modern dark UI** — responsive, sidebar navigation
- **Windows executable** — double-click to launch, interactive console
- **Console commands** — `reload`, `stop`, `clear`, `help`

---

## 📦 Project Structure

```
mtnechat/
├── MtneChat.exe          # Windows executable (generated)
├── public/               # Web files (must stay next to the exe)
│   ├── index.html        # Main chat page
│   ├── script.js         # Chat client logic
│   ├── admin.html        # Admin panel page
│   ├── admin.js          # Admin client logic
│   ├── docs.html         # API documentation page
│   ├── error.html        # 404/500 error page
│   ├── i18n.js           # Translations (fr/en)
│   └── style.css         # Styles
├── server.js             # Node.js server (Express + WebSocket)
├── launcher.js           # Launcher with interactive console
├── package.json          # Dependencies and scripts
├── history.json          # Message history (auto-generated)
├── logs.txt              # Message logs (auto-generated)
├── connections.txt       # Connection/disconnection logs (auto-generated)
└── bans.txt              # Banned IPs list (auto-generated)
```

---

## 🖥️ Quick Start (with exe)

1. Download the folder containing `MtneChat.exe` + the `public/` folder
2. Double-click `MtneChat.exe`
3. The console opens and displays the local URL
4. Open your browser at `http://localhost:3000`
5. Choose a username and start chatting

**Admin panel**: `http://localhost:3000/admin`  
**API docs**: `http://localhost:3000/admin/docs`

> Default admin password: `admin123` (change it in `server.js`)

---

## 🛠️ Install from Source

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- npm

### Install

```bash
git clone https://github.com/Hugo/mtnechat.git
cd mtnechat
npm install
```

### Run the server

```bash
npm start
```

Server starts on `http://localhost:3000`.

### Build the Windows executable

```bash
npm run build
```

Creates `MtneChat.exe` at the root. To distribute: copy the exe + the `public/` folder together.

---

## ⚙️ Configuration

All settings are in the `CONFIG` block at the top of `server.js`:

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `ADMIN_PASSWORD` | `"admin123"` | Admin panel password |
| `MAX_HISTORY` | `50` | Max messages kept in history |
| `MAX_MESSAGE_LENGTH` | `500` | Max message length (chars) |
| `RATE_LIMIT_MS` | `1000` | Min delay between 2 messages (ms) |
| `MIN_USERNAME_LENGTH` | `2` | Min username length |
| `MAX_USERNAME_LENGTH` | `20` | Max username length |
| `KICK_DURATION_MS` | `15000` | Kick duration (ms) |
| `ADMIN_MAX_ATTEMPTS` | `5` | Login attempts before lockout |
| `ADMIN_BLOCK_DURATION_MS` | `300000` | Lockout duration (ms) |
| `SERVER_NAME` | `"MtneChat"` | Display name (shown everywhere) |
| `VERSION` | `"2.2.0"` | Server version |
| `LANG` | `"fr"` | Language: `"fr"` or `"en"` |

---

## 🌐 Internationalization (i18n)

Change `LANG` in config to switch the entire UI:
- `"fr"` — French
- `"en"` — English

All translations are in `public/i18n.js`. Add your own language by duplicating a block.

---

## 🔒 Admin Panel

Accessible only at `/admin` (no visible link in the chat interface).

### Features

| Section | Actions |
|---------|---------|
| **Users** | List connected users, Kick, Ban |
| **Messages** | View all messages in real-time, Delete, Kick/Ban/Warn author |
| **Bans** | List banned IPs, Ban new IP, Unban |
| **Actions** | Lock/Unlock chat, Clear chat, Clear logs |

### Security
- Password authentication with session token
- Anti-bruteforce (5 attempts → 5 min lockout)
- `noindex` meta tag (hidden from search engines)

---

## 📡 Technical Architecture

- **Backend**: Express.js + WebSocket (`ws`) + Helmet
- **Frontend**: HTML/CSS/JS vanilla
- **Communication**: Bidirectional WebSocket
- **Storage**: JSON and text files on disk
- **Packaging**: `pkg` for Windows executable
- **Security**: Helmet headers, rate limiting, input sanitization, session tokens

### WebSocket Message Types

| Type | Direction | Description |
|------|-----------|-------------|
| `setUsername` | Client → Server | Register username (required to participate) |
| `message` | Both | Chat message |
| `history` | Server → Client | History sent on first connection |
| `clientCount` | Server → Client | Online user count |
| `chatLocked` | Server → Client | Chat lock/unlock notification |
| `chatCleared` | Server → Client | Chat cleared notification |
| `messageDeleted` | Server → Client | Message deleted notification |
| `banned` | Server → Client | Ban notification |
| `kicked` | Server → Client | Kick notification |
| `adminAlert` | Server → Client | Admin warning/popup |
| `system` | Server → Client | System message |

---

## 🖥️ Console Commands

When running the exe, type in the console:

| Command | Description |
|---------|-------------|
| `reload` | Restart the server (reloads config) |
| `stop` | Stop the server |
| `clear` | Clear the console |
| `help` | Show available commands |

---

## 📋 Distribution

To distribute the app:

```
📁 MtneChat/
├── MtneChat.exe
└── 📁 public/
    ├── index.html
    ├── script.js
    ├── admin.html
    ├── admin.js
    ├── docs.html
    ├── error.html
    ├── i18n.js
    └── style.css
```

Files `logs.txt`, `bans.txt`, `connections.txt`, and `history.json` are created automatically on first launch.

---

## 📝 License

Personal project — Hugo.
