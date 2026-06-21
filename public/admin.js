// === Admin Page ===
let adminLoggedIn = false;
let adminToken = '';
const onlineCountEl = document.getElementById('onlineCount');

// Load server name
(async function loadConfig() {
  try {
    const res = await fetch('/api/config');
    const config = await res.json();
    document.querySelectorAll('.server-name').forEach(el => el.textContent = config.serverName + ' Admin');
    document.title = config.serverName + ' - Admin';
  } catch {}
})();

// WebSocket pour le compteur en ligne + messages temps réel
let ws;
function connectWs() {
  ws = new WebSocket(`ws://${location.host}`);
  ws.onmessage = e => {
    try {
      const msg = JSON.parse(e.data);
      if (msg.type === 'clientCount') onlineCountEl.textContent = msg.count;
      if (msg.type === 'message' && adminLoggedIn) loadMessages();
      if (msg.type === 'messageDeleted' && adminLoggedIn) loadMessages();
      if (msg.type === 'chatCleared' && adminLoggedIn) loadMessages();
    } catch {}
  };
  ws.onclose = () => setTimeout(connectWs, 5000);
}
connectWs();

// Mobile menu
document.getElementById('menuToggle').onclick = () => document.querySelector('.sidebar').classList.toggle('open');

// === Navigation admin ===
const sections = ['users', 'messages', 'bans', 'actions'];
const navBtns = {
  users: document.getElementById('navUsers'),
  messages: document.getElementById('navMessages'),
  bans: document.getElementById('navBans'),
  actions: document.getElementById('navActions')
};

function showSection(name) {
  sections.forEach(s => {
    document.getElementById('section-' + s).style.display = s === name ? 'block' : 'none';
  });
  Object.values(navBtns).forEach(b => b.classList.remove('active'));
  navBtns[name].classList.add('active');
  document.querySelector('.sidebar').classList.remove('open');
}

Object.keys(navBtns).forEach(key => {
  navBtns[key].onclick = () => showSection(key);
});

// Login
document.getElementById('adminLoginBtn').onclick = adminLogin;
document.getElementById('adminPassword').addEventListener('keydown', e => { if (e.key === 'Enter') adminLogin(); });

async function adminLogin() {
  const password = document.getElementById('adminPassword').value;
  const errorEl = document.getElementById('adminError');
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });
    const data = await res.json();
    if (data.success) {
      adminLoggedIn = true;
      adminToken = data.token;
      document.getElementById('adminLogin').style.display = 'none';
      document.getElementById('adminPanel').style.display = 'block';
      loadClients();
      loadBans();
      loadMessages();
      loadLockStatus();
    } else {
      errorEl.textContent = data.error || t('admin.loginError');
    }
  } catch {
    errorEl.textContent = t('admin.connectionError');
  }
}

// === Clients ===
async function loadClients() {
  if (!adminLoggedIn) return;
  try {
    const res = await fetch('/api/admin/clients');
    const clients = await res.json();
    const list = document.getElementById('clientsList');
    if (clients.length === 0) {
      list.innerHTML = `<p class="no-data">${t('admin.noUsers')}</p>`;
      return;
    }
    list.innerHTML = clients.map(c => `
      <div class="client-item">
        <div class="client-info">
          <span class="client-name">#${c.id} - ${c.username}</span>
          <span class="client-ip copyable" onclick="copyText('${c.ip}')" title="Click to copy">${c.ip}</span>
          ${c.fingerprint ? `<span class="client-fp">${c.fingerprint.substring(0, 8)}...</span>` : ''}
        </div>
        <div class="client-actions">
          <button class="btn-kick" onclick="kickClient(${c.id})"><i class="fas fa-right-from-bracket"></i> ${t('admin.kickBtn')}</button>
          <button class="btn-ban-client" onclick="banClient('${c.ip}')"><i class="fas fa-ban"></i> ${t('admin.banBtn')}</button>
        </div>
      </div>
    `).join('');
  } catch {}
}

// === Messages ===
async function loadMessages() {
  if (!adminLoggedIn) return;
  try {
    const res = await fetch('/api/admin/messages');
    const messages = await res.json();
    const list = document.getElementById('messagesList');
    if (messages.length === 0) {
      list.innerHTML = `<p class="no-data">${t('admin.noMessages')}</p>`;
      return;
    }
    list.innerHTML = messages.map(m => {
      const t = new Date(m.time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      return `
      <div class="message-admin-item">
        <div class="message-admin-content">
          <span class="message-admin-author">${m.user}</span>
          <span class="message-admin-time">${t}</span>
          <p class="message-admin-text">${m.text}</p>
        </div>
        <div class="message-admin-actions">
          <button class="btn-msg-action warn" onclick="warnUser('${m.user}')" title="Avertissement"><i class="fas fa-bullhorn"></i></button>
          <button class="btn-msg-action kick" onclick="kickUser('${m.user}')" title="Kick"><i class="fas fa-shoe-prints"></i></button>
          <button class="btn-msg-action ban" onclick="banUser('${m.user}')" title="Ban"><i class="fas fa-ban"></i></button>
          <button class="btn-msg-action delete" onclick="deleteMessage(${m.id})" title="Supprimer"><i class="fas fa-trash"></i></button>
        </div>
      </div>`;
    }).join('');
  } catch {}
}

async function deleteMessage(id) {
  try {
    await fetch('/api/admin/delete-message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    loadMessages();
  } catch {}
}

async function warnUser(username) {
  const message = prompt(`${t('admin.warnPrompt')} ${username} :`);
  if (!message) return;
  try {
    await fetch('/api/admin/warn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, message })
    });
  } catch {}
}

async function kickUser(username) {
  if (!confirm(`${t('admin.kickConfirm')} ${username} ?`)) return;
  try {
    await fetch('/api/admin/kick-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username })
    });
    loadClients();
  } catch {}
}

async function banUser(username) {
  if (!confirm(`${t('admin.banConfirm')} ${username} ?`)) return;
  try {
    await fetch('/api/admin/ban-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username })
    });
    loadClients();
    loadBans();
  } catch {}
}

// === Bans ===
async function loadBans() {
  if (!adminLoggedIn) return;
  try {
    const res = await fetch('/api/admin/bans');
    const entries = await res.json();
    const list = document.getElementById('bansList');

    if (entries.length === 0) {
      list.innerHTML = `<p class="no-data">${t('admin.noBans')}</p>`;
      return;
    }

    list.innerHTML = entries.map((b, i) => `
      <div class="ban-item">
        <div class="ban-info">
          <span class="ban-username"><i class="fas fa-user"></i> ${b.username}</span>
          <span class="ban-details">
            <span class="ban-badge">IP: ${b.ip}</span>
            ${b.fingerprint ? `<span class="ban-badge fp">FP: ${b.fingerprint.substring(0, 8)}...</span>` : ''}
          </span>
          <span class="ban-date">${new Date(b.date).toLocaleDateString()}</span>
        </div>
        <button class="btn-unban" onclick="unbanEntry(${i})"><i class="fas fa-check"></i> ${t('admin.unbanBtn')}</button>
      </div>
    `).join('');
  } catch {}
}

async function unbanEntry(index) {
  try {
    await fetch('/api/admin/unban', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ index })
    });
    loadBans();
  } catch {}
}

// === Actions ===
async function loadLockStatus() {
  try {
    const res = await fetch('/api/admin/lock-status');
    const data = await res.json();
    const statusEl = document.getElementById('lockStatus');
    if (data.locked) {
      statusEl.innerHTML = `<span class="lock-badge locked"><i class="fas fa-lock"></i> ${t('admin.chatLockedStatus')}</span>`;
    } else {
      statusEl.innerHTML = `<span class="lock-badge unlocked"><i class="fas fa-lock-open"></i> ${t('admin.chatUnlockedStatus')}</span>`;
    }
  } catch {}
}

document.getElementById('clearChatBtn').onclick = async () => {
  if (!confirm(t('admin.clearChatConfirm'))) return;
  try {
    await fetch('/api/admin/clear-chat', { method: 'POST' });
    loadMessages();
  } catch {}
};

document.getElementById('lockChatBtn').onclick = async () => {
  try {
    await fetch('/api/admin/lock', { method: 'POST' });
    loadLockStatus();
  } catch {}
};

document.getElementById('unlockChatBtn').onclick = async () => {
  try {
    await fetch('/api/admin/unlock', { method: 'POST' });
    loadLockStatus();
  } catch {}
};

document.getElementById('clearLogsBtn').onclick = async () => {
  if (!confirm(t('admin.clearLogsConfirm'))) return;
  try {
    await fetch('/api/admin/clear-logs', { method: 'POST' });
    alert(t('admin.logsCleared'));
  } catch {}
};

// === Kick / Ban ===
async function kickClient(id) {
  try {
    await fetch('/api/admin/kick', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    loadClients();
  } catch {}
}

async function banClient(ip) {
  try {
    await fetch('/api/admin/ban', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip })
    });
    loadClients();
    loadBans();
  } catch {}
}

document.getElementById('banIpBtn').onclick = async () => {
  const ip = document.getElementById('banIpInput').value.trim();
  if (!ip) return;
  try {
    await fetch('/api/admin/ban', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip })
    });
    document.getElementById('banIpInput').value = '';
    loadClients();
    loadBans();
  } catch {}
};

// Refresh buttons
document.getElementById('refreshClients').onclick = loadClients;
document.getElementById('refreshBans').onclick = loadBans;
document.getElementById('refreshMessages').onclick = loadMessages;

// Copy text to clipboard
function copyText(text) {
  navigator.clipboard.writeText(text).then(() => {
    // Brief visual feedback could be added here
  }).catch(() => {});
}

// Auto-refresh every 10s
setInterval(() => {
  if (adminLoggedIn) {
    loadClients();
    loadMessages();
  }
}, 500);
