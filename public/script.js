// === Chat ===
let ws;
let isBanned = false;
let historyLoaded = false;
let username = '';
const messagesEl = document.getElementById('messages');
const textEl = document.getElementById('text');
const sendBtn = document.getElementById('send');
const onlineCountEl = document.getElementById('onlineCount');
const connectionStatus = document.getElementById('connectionStatus');
const displayUsername = document.getElementById('displayUsername');

// === Username Modal ===
const usernameModal = document.getElementById('usernameModal');
const usernameInput = document.getElementById('usernameInput');
const usernameBtn = document.getElementById('usernameBtn');
const usernameError = document.getElementById('usernameError');

// Vérifier si un pseudo est déjà stocké
const savedUsername = localStorage.getItem('openchat_username');
if (savedUsername) {
  username = savedUsername;
  displayUsername.textContent = username;
  document.getElementById('settingsCurrentName').textContent = username;
  usernameModal.style.display = 'none';
  showTab('chat');
  connect();
}

usernameBtn.onclick = submitUsername;
usernameInput.addEventListener('keydown', e => { if (e.key === 'Enter') submitUsername(); });

function submitUsername() {
  const val = usernameInput.value.trim();
  if (!val) {
    usernameError.textContent = t('username.errorEmpty');
    return;
  }
  if (val.length < 2) {
    usernameError.textContent = t('username.errorTooShort');
    return;
  }
  username = val;
  localStorage.setItem('openchat_username', username);
  displayUsername.textContent = username;
  document.getElementById('settingsCurrentName').textContent = username;
  usernameModal.style.display = 'none';
  showTab('chat');
  connect();
}

// === Tabs ===
function showTab(tab) {
  document.querySelectorAll('.tab-content').forEach(t => t.style.display = 'none');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const target = document.getElementById('tab-' + tab);
  if (target) {
    target.style.display = 'flex';
  }
}

document.getElementById('navChat').onclick = () => {
  showTab('chat');
  document.getElementById('navChat').classList.add('active');
  document.getElementById('sidebar').classList.remove('open');
};
document.getElementById('navSettings').onclick = () => {
  showTab('settings');
  document.getElementById('navSettings').classList.add('active');
  document.getElementById('sidebar').classList.remove('open');
};
document.getElementById('navCredits').onclick = () => {
  showTab('credits');
  document.getElementById('navCredits').classList.add('active');
  document.getElementById('sidebar').classList.remove('open');
};
document.getElementById('navLegal').onclick = () => {
  showTab('legal');
  document.getElementById('navLegal').classList.add('active');
  document.getElementById('sidebar').classList.remove('open');
  loadLegalContent();
};

// === Settings: Change username ===
document.getElementById('changeUsernameBtn').onclick = changeUsername;
document.getElementById('newUsernameInput').addEventListener('keydown', e => { if (e.key === 'Enter') changeUsername(); });

function changeUsername() {
  const val = document.getElementById('newUsernameInput').value.trim();
  const successEl = document.getElementById('changeNameSuccess');
  if (!val || val.length < 2) {
    successEl.textContent = t('settings.changeTooShort');
    successEl.style.color = 'var(--danger)';
    return;
  }
  username = val;
  localStorage.setItem('openchat_username', username);
  displayUsername.textContent = username;
  document.getElementById('settingsCurrentName').textContent = username;
  document.getElementById('newUsernameInput').value = '';
  successEl.textContent = t('settings.changeSuccess');
  successEl.style.color = 'var(--success)';
  // Prévenir le serveur
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'setUsername', user: username }));
  }
  setTimeout(() => { successEl.textContent = ''; }, 3000);
}

// === WebSocket ===
function connect() {
  if (isBanned) return;
  if (ws) {
    ws.onclose = null;
    ws.onerror = null;
    try { ws.close(); } catch {}
  }
  ws = new WebSocket(`ws://${location.host}`);
  ws.onopen = () => {
    addSystemMsg(t('chat.connectedMsg'));
    connectionStatus.innerHTML = '<i class="fas fa-circle"></i> ' + t('chat.connected');
    connectionStatus.classList.remove('disconnected');
    // Generate or get persistent fingerprint
    let fingerprint = localStorage.getItem('openchat_fp');
    if (!fingerprint) {
      fingerprint = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substr(2) + Date.now().toString(36);
      localStorage.setItem('openchat_fp', fingerprint);
    }
    ws.send(JSON.stringify({ type: 'setUsername', user: username, fingerprint }));
  };
  ws.onmessage = e => {
    try {
      const msg = JSON.parse(e.data);
      if (msg.type === 'message') addChatMsg(msg.user, msg.text, msg.time, msg.id);
      if (msg.type === 'history') {
        if (!historyLoaded) {
          msg.messages.forEach(m => addChatMsg(m.user, m.text, m.time, m.id));
          historyLoaded = true;
        }
      }
      if (msg.type === 'clientCount') onlineCountEl.textContent = msg.count;
      if (msg.type === 'banned') {
        isBanned = true;
        addBanMsg(msg.message);
        ws.onclose = null;
        connectionStatus.innerHTML = '<i class="fas fa-ban"></i> ' + t('chat.banned');
        connectionStatus.classList.add('disconnected');
        // Disable input
        textEl.disabled = true;
        textEl.placeholder = '';
        sendBtn.disabled = true;
      }
      if (msg.type === 'kicked') {
        addKickMsg(msg.message);
        ws.onclose = null;
        connectionStatus.innerHTML = '<i class="fas fa-shoe-prints"></i> ' + t('chat.kicked');
        connectionStatus.classList.add('disconnected');
        const match = msg.message.match(/(\d+) secondes/);
        const delay = match ? parseInt(match[1]) * 1000 : 15000;
        setTimeout(() => {
          connectionStatus.innerHTML = '<i class="fas fa-circle"></i> ' + t('chat.reconnecting');
          connect();
        }, delay);
      }
      if (msg.type === 'chatCleared') {
        messagesEl.innerHTML = '';
        addSystemMsg(t('chat.chatCleared'));
      }
      if (msg.type === 'chatLocked') {
        if (msg.locked) {
          addSystemMsg(t('chat.chatLocked'));
          textEl.disabled = true;
          textEl.placeholder = t('chat.placeholderLocked');
          sendBtn.disabled = true;
        } else {
          addSystemMsg(t('chat.chatUnlocked'));
          textEl.disabled = false;
          textEl.placeholder = t('chat.placeholder');
          sendBtn.disabled = false;
        }
      }
      if (msg.type === 'system') {
        addSystemMsg(msg.message);
      }
      if (msg.type === 'adminAlert') {
        addAdminAlert(msg.message);
      }
      if (msg.type === 'messageDeleted') {
        const msgEl = document.querySelector(`[data-msg-id="${msg.id}"]`);
        if (msgEl) msgEl.remove();
        if (msg.user === username) {
          addSystemMsg(t('chat.messageDeleted'));
        }
      }
    } catch {}
  };
  ws.onclose = () => {
    if (isBanned) return;
    addSystemMsg(t('chat.disconnectedMsg'));
    connectionStatus.innerHTML = '<i class="fas fa-circle"></i> ' + t('chat.disconnected');
    connectionStatus.classList.add('disconnected');
    setTimeout(connect, 5000);
  };
  ws.onerror = () => {};
}

// === Messages ===
function addSystemMsg(text) {
  const div = document.createElement('div');
  div.className = 'msg system';
  div.textContent = text;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addBanMsg(text) {
  const div = document.createElement('div');
  div.className = 'msg banned';
  div.innerHTML = `<i class="fas fa-ban"></i> ${text}`;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addKickMsg(text) {
  const div = document.createElement('div');
  div.className = 'msg kicked';
  div.innerHTML = `<i class="fas fa-shoe-prints"></i> ${text}`;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addAdminAlert(text) {
  const div = document.createElement('div');
  div.className = 'msg admin-alert';
  div.innerHTML = `<i class="fas fa-bullhorn"></i> <strong>${t('chat.adminAlertPrefix')}</strong> ${text}`;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addChatMsg(user, text, time, msgId) {
  const div = document.createElement('div');
  div.className = 'msg user';
  if (msgId) div.setAttribute('data-msg-id', msgId);
  const t = time ? new Date(time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
  div.innerHTML = `
    <div class="msg-author">${user}</div>
    <div class="msg-text">${text}</div>
    <div class="msg-time">${t}</div>
  `;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

sendBtn.onclick = () => sendMessage();
textEl.addEventListener('keydown', e => { if (e.key === 'Enter') sendMessage(); });

function sendMessage() {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  const text = textEl.value.trim();
  if (!text) return;
  ws.send(JSON.stringify({ type: 'message', user: username, text }));
  textEl.value = '';
}

// === Mobile menu ===
document.getElementById('menuToggle').onclick = () => document.getElementById('sidebar').classList.toggle('open');
document.getElementById('menuToggle2').onclick = () => document.getElementById('sidebar').classList.toggle('open');
document.getElementById('menuToggle3').onclick = () => document.getElementById('sidebar').classList.toggle('open');
document.getElementById('menuToggle4').onclick = () => document.getElementById('sidebar').classList.toggle('open');

// Close sidebar when clicking outside on mobile
document.addEventListener('click', (e) => {
  const sidebar = document.getElementById('sidebar');
  if (sidebar.classList.contains('open') && !sidebar.contains(e.target) && !e.target.closest('.menu-toggle')) {
    sidebar.classList.remove('open');
  }
});

// === Legal content ===
let currentLegalKey = 'legalNotice';

async function loadLegalContent() {
  try {
    const res = await fetch('/legal.json?' + Date.now());
    if (!res.ok) return;
    const legalData = await res.json();
    const content = legalData[currentLegalKey];
    const el = document.getElementById('legalContent');
    if (content) {
      if (typeof marked !== 'undefined' && marked.parse) {
        el.innerHTML = marked.parse(content);
      } else {
        el.textContent = content;
      }
      el.style.fontStyle = 'normal';
    } else {
      el.textContent = t('legal.empty');
      el.style.fontStyle = 'italic';
    }
  } catch (e) {
    console.error('Legal load error:', e);
  }
}

// Legal tabs
document.getElementById('legalTabs').addEventListener('click', (e) => {
  const btn = e.target.closest('.legal-tab');
  if (!btn) return;
  document.querySelectorAll('#legalTabs .legal-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentLegalKey = btn.dataset.key;
  loadLegalContent();
});

// === Load server config (name, version, limits, theme, features) ===
(async function loadConfig() {
  try {
    const res = await fetch('/api/config');
    const config = await res.json();

    // Server name & version
    document.querySelectorAll('.server-name').forEach(el => el.textContent = config.serverName);
    document.querySelectorAll('.server-version').forEach(el => el.textContent = config.version);
    document.title = config.serverName;

    // Apply theme
    if (config.theme) {
      const root = document.documentElement;
      const t = config.theme;
      if (t.primary) root.style.setProperty('--primary', t.primary);
      if (t.primaryDark) root.style.setProperty('--primary-dark', t.primaryDark);
      if (t.accent) root.style.setProperty('--accent', t.accent);
      if (t.bgDark) root.style.setProperty('--bg-dark', t.bgDark);
      if (t.bgSidebar) root.style.setProperty('--bg-sidebar', t.bgSidebar);
      if (t.bgMain) root.style.setProperty('--bg-main', t.bgMain);
      if (t.bgCard) root.style.setProperty('--bg-card', t.bgCard);
      if (t.text) root.style.setProperty('--text', t.text);
      if (t.textMuted) root.style.setProperty('--text-muted', t.textMuted);
      if (t.danger) root.style.setProperty('--danger', t.danger);
      if (t.success) root.style.setProperty('--success', t.success);
      if (t.border) root.style.setProperty('--border', t.border);
    }

    // Features toggle
    if (config.features) {
      if (!config.features.showLegal) {
        const btn = document.getElementById('navLegal');
        if (btn) btn.style.display = 'none';
      }
      if (!config.features.showSettings) {
        const btn = document.getElementById('navSettings');
        if (btn) btn.style.display = 'none';
      }
      if (!config.features.showOnlineCount) {
        const el = document.querySelector('.sidebar-info');
        if (el) el.style.display = 'none';
      }
    }

    // Credits
    if (config.credits) {
      if (!config.credits.enabled) {
        const btn = document.getElementById('navCredits');
        if (btn) btn.style.display = 'none';
      } else {
        if (!config.credits.showTechs) {
          const techs = document.querySelector('.credits-techs');
          if (techs) techs.style.display = 'none';
        }
        if (!config.credits.showVersion) {
          const ver = document.querySelector('.credits-version');
          if (ver) ver.style.display = 'none';
        }
        if (config.credits.showGithubLink && config.credits.githubRepo) {
          const link = document.getElementById('creditsGithubLink');
          if (link) link.href = config.credits.githubRepo;
        } else {
          const gh = document.getElementById('creditsGithub');
          if (gh) gh.style.display = 'none';
        }
        if (config.credits.customMessage) {
          const custom = document.getElementById('creditsCustom');
          if (custom) { custom.textContent = config.credits.customMessage; custom.style.display = 'block'; }
        }
      }
    }
  } catch {}
})();
