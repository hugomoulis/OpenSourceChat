let adminLoggedIn = false;
let adminToken = '';
const onlineCountEl = document.getElementById('onlineCount');

(async function loadConfig() {
  try {
    const res = await fetch('/api/config');
    const config = await res.json();
    document.querySelectorAll('.server-name').forEach(el => el.textContent = config.serverName + ' Admin');
    document.title = config.serverName + ' - Admin';
  } catch {}
})();

function esc(value) {
  const map = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[<>&"']/g, c => map[c]);
}

function post(url, body) {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
    body: JSON.stringify(body || {})
  });
}

const clickActions = {
  warn: el => warnById(Number(el.dataset.id)),
  kick: el => kickById(Number(el.dataset.id)),
  ban: el => banById(Number(el.dataset.id)),
  banName: el => banUser(el.dataset.name),
  delete: el => deleteMessage(Number(el.dataset.id)),
  unban: el => unbanEntry(Number(el.dataset.id)),
  channel: el => deleteChannel(el.dataset.name),
  legal: el => showLegalTab(el)
};

document.addEventListener('click', e => {
  const legalTab = e.target.closest('[data-legal]');
  if (legalTab) return clickActions.legal(legalTab);
  const el = e.target.closest('[data-action]');
  if (el && !el.disabled) clickActions[el.dataset.action](el);
});

let ws;
function connectWs() {
  ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`);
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

document.getElementById('menuToggle').onclick = () => document.querySelector('.sidebar').classList.toggle('open');

const sections = ['users', 'messages', 'bans', 'actions', 'channels', 'legal'];
const navBtns = {
  users: document.getElementById('navUsers'),
  messages: document.getElementById('navMessages'),
  bans: document.getElementById('navBans'),
  actions: document.getElementById('navActions'),
  channels: document.getElementById('navChannels'),
  legal: document.getElementById('navLegal')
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

document.getElementById('adminLoginBtn').onclick = adminLogin;
document.getElementById('adminPassword').addEventListener('keydown', e => { if (e.key === 'Enter') adminLogin(); });

async function adminLogin() {
  const password = document.getElementById('adminPassword').value;
  const errorEl = document.getElementById('adminError');
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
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
      loadAdminChannels();
    } else {
      errorEl.textContent = data.error || t('admin.loginError');
    }
  } catch {
    errorEl.textContent = t('admin.connectionError');
  }
}

async function loadClients() {
  if (!adminLoggedIn) return;
  try {
    const [clientsRes, trackingRes] = await Promise.all([
      fetch('/api/admin/clients', { headers: { 'X-Admin-Token': adminToken } }),
      fetch('/api/admin/ip-tracking', { headers: { 'X-Admin-Token': adminToken } })
    ]);
    const clients = await clientsRes.json();
    const tracking = await trackingRes.json();
    const onlineUsernames = new Set(clients.map(c => c.username));

    const onlineList = document.getElementById('clientsOnlineList');
    if (clients.length === 0) {
      onlineList.innerHTML = `<p class="no-data">${t('admin.noUsers')}</p>`;
    } else {
      onlineList.innerHTML = clients.map(c => {
        const tracked = tracking.find(tr => tr.usernames.includes(c.username));
        const allNames = tracked ? tracked.usernames : [c.username];
        return `
        <div class="client-item">
          <div class="client-info">
            <span class="client-name"><span class="online-badge">●</span> ${esc(c.username)}</span>
            ${allNames.length > 1 ? `<span class="client-fp">${t('admin.alsoKnownAs')} ${esc(allNames.filter(n => n !== c.username).join(', '))}</span>` : ''}
          </div>
          <div class="client-actions">
            <button class="btn-msg-action warn" data-action="warn" data-id="${c.id}" title="${t('admin.warnPrompt')}"><i class="fas fa-bullhorn"></i></button>
            <button class="btn-msg-action kick" data-action="kick" data-id="${c.id}" title="${t('admin.kickBtn')}"><i class="fas fa-shoe-prints"></i></button>
            <button class="btn-msg-action ban" data-action="ban" data-id="${c.id}" title="${t('admin.banBtn')}"><i class="fas fa-ban"></i></button>
          </div>
        </div>`;
      }).join('');
    }

    const offlineList = document.getElementById('clientsOfflineList');
    const offlineEntries = tracking.filter(e => !e.online);
    if (offlineEntries.length === 0) {
      offlineList.innerHTML = `<p class="no-data">${t('admin.noOffline')}</p>`;
    } else {
      offlineList.innerHTML = offlineEntries.map(e => {
        const lastName = e.usernames.slice(-1)[0] || '—';
        const bannedBadge = e.banned ? '<span style="font-size:0.7rem;padding:2px 6px;border-radius:3px;background:rgba(255,107,107,0.15);color:var(--danger);margin-left:6px;">BANNED</span>' : '';
        return `
        <div class="client-item tracking-item">
          <div class="client-info">
            <span class="client-name"><span class="offline-badge">○</span> ${esc(lastName)}${bannedBadge}</span>
            ${e.usernames.length > 1 ? `<span class="client-fp">${t('admin.allPseudos')} ${esc(e.usernames.join(', '))}</span>` : ''}
            <span class="client-ip">${t('admin.lastSeen')} ${e.lastSeen ? new Date(e.lastSeen).toLocaleString() : '—'}</span>
          </div>
          <div class="client-actions">
            <button class="btn-msg-action warn disabled" disabled title="${t('admin.offline')}"><i class="fas fa-bullhorn"></i></button>
            <button class="btn-msg-action kick disabled" disabled title="${t('admin.offline')}"><i class="fas fa-shoe-prints"></i></button>
            <button class="btn-msg-action ban ${e.banned ? 'disabled' : ''}" ${e.banned ? 'disabled' : `data-action="banName" data-name="${esc(lastName)}"`} title="${t('admin.banBtn')}"><i class="fas fa-ban"></i></button>
          </div>
        </div>`;
      }).join('');
    }
  } catch {}
}

async function loadMessages() {
  if (!adminLoggedIn) return;
  try {
    const res = await fetch('/api/admin/messages', { headers: { 'X-Admin-Token': adminToken } });
    const messages = await res.json();
    const list = document.getElementById('messagesList');
    if (messages.length === 0) {
      list.innerHTML = `<p class="no-data">${t('admin.noMessages')}</p>`;
      return;
    }
    list.innerHTML = messages.map(m => {
      const time = new Date(m.time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const isOnline = m.online;
      const disabledClass = isOnline ? '' : 'disabled';
      const disabledAttr = isOnline ? '' : 'disabled';
      return `
      <div class="message-admin-item">
        <div class="message-admin-content">
          <span class="message-admin-author">${m.user}</span>
          <span class="message-admin-time">${time}</span>
          <span class="msg-channel-badge">#${esc(m.channel || 'general')}</span>
          ${isOnline ? '<span class="online-badge">●</span>' : '<span class="offline-badge">○</span>'}
          <p class="message-admin-text">${m.text}</p>
        </div>
        <div class="message-admin-actions">
          <button class="btn-msg-action warn ${disabledClass}" data-action="warn" data-id="${m.sessionId}" ${disabledAttr} title="${t('admin.warnPrompt')}"><i class="fas fa-bullhorn"></i></button>
          <button class="btn-msg-action kick ${disabledClass}" data-action="kick" data-id="${m.sessionId}" ${disabledAttr} title="${t('admin.kickBtn')}"><i class="fas fa-shoe-prints"></i></button>
          <button class="btn-msg-action ban" ${isOnline ? `data-action="ban" data-id="${m.sessionId}"` : `data-action="banName" data-name="${m.user}"`} title="${t('admin.banBtn')}"><i class="fas fa-ban"></i></button>
          <button class="btn-msg-action delete" data-action="delete" data-id="${m.id}" title="Delete"><i class="fas fa-trash"></i></button>
        </div>
      </div>`;
    }).join('');
  } catch {}
}

async function deleteMessage(id) {
  try {
    await fetch('/api/admin/delete-message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ id })
    });
    loadMessages();
  } catch {}
}

async function warnUser(username) {
  const message = prompt(t('admin.warnPrompt'));
  if (!message) return;
  const res = await fetch('/api/admin/clients', { headers: { 'X-Admin-Token': adminToken } });
  const clients = await res.json();
  const client = clients.find(c => c.username === username);
  if (!client) return;
  try {
    await fetch('/api/admin/warn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ id: client.id, message })
    });
  } catch {}
}

async function kickUser(username) {
  if (!confirm(t('admin.kickConfirm'))) return;
  const res = await fetch('/api/admin/clients', { headers: { 'X-Admin-Token': adminToken } });
  const clients = await res.json();
  const client = clients.find(c => c.username === username);
  if (!client) return;
  try {
    await fetch('/api/admin/kick-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ id: client.id })
    });
    loadClients();
  } catch {}
}

async function banUser(username) {
  const reason = prompt(t('admin.banConfirm'));
  if (!reason) return;
  try {
    await fetch('/api/admin/ban', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ username, reason })
    });
    loadClients();
    loadBans();
  } catch {}
}

async function warnById(id) {
  const message = prompt(t('admin.warnPrompt'));
  if (!message) return;
  try {
    await fetch('/api/admin/warn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ id, message })
    });
  } catch {}
}

async function kickById(id) {
  if (!confirm(t('admin.kickConfirm'))) return;
  try {
    await fetch('/api/admin/kick-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ id })
    });
    loadClients();
  } catch {}
}

async function banById(id) {
  const reason = prompt(t('admin.banConfirm'));
  if (!reason) return;
  try {
    await fetch('/api/admin/ban-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ id, reason })
    });
    loadClients();
    loadBans();
  } catch {}
}

async function loadBans() {
  if (!adminLoggedIn) return;
  try {
    const res = await fetch('/api/admin/bans', { headers: { 'X-Admin-Token': adminToken } });
    const entries = await res.json();
    const list = document.getElementById('bansList');

    if (entries.length === 0) {
      list.innerHTML = `<p class="no-data">${t('admin.noBans')}</p>`;
      return;
    }

    list.innerHTML = entries.map(b => `
      <div class="ban-item">
        <div class="ban-info">
          <span class="ban-username"><i class="fas fa-user"></i> ${esc(b.username)}</span>
          <span class="ban-details">
            <span class="ban-badge">${esc(b.reason)}</span>
          </span>
          <span class="ban-date">${new Date(b.date).toLocaleDateString()}</span>
        </div>
        <button class="btn-unban" data-action="unban" data-id="${b.index}"><i class="fas fa-check"></i> ${t('admin.unbanBtn')}</button>
      </div>
    `).join('');
  } catch {}
}

async function unbanEntry(index) {
  try {
    await fetch('/api/admin/unban', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ index })
    });
    loadBans();
  } catch {}
}

async function loadLockStatus() {
  try {
    const res = await fetch('/api/admin/lock-status', { headers: { 'X-Admin-Token': adminToken } });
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
    await post('/api/admin/clear-chat');
    loadMessages();
  } catch {}
};

document.getElementById('lockChatBtn').onclick = async () => {
  try {
    await post('/api/admin/lock');
    loadLockStatus();
  } catch {}
};

document.getElementById('unlockChatBtn').onclick = async () => {
  try {
    await post('/api/admin/unlock');
    loadLockStatus();
  } catch {}
};

document.getElementById('clearLogsBtn').onclick = async () => {
  if (!confirm(t('admin.clearLogsConfirm'))) return;
  try {
    await post('/api/admin/clear-logs');
    alert(t('admin.logsCleared'));
  } catch {}
};

async function loadAdminChannels() {
  if (!adminLoggedIn) return;
  try {
    const res = await fetch('/api/channels', { headers: { 'X-Admin-Token': adminToken } });
    const channels = await res.json();
    const list = document.getElementById('adminChannelsList');
    list.innerHTML = channels.map(c => `
      <div class="client-item">
        <div class="client-info">
          <span class="client-name"><i class="fas fa-hashtag"></i> ${esc(c.name)}</span>
          <span class="client-ip">${esc(c.id)}</span>
        </div>
        ${c.id !== 'general' ? `<button class="btn-msg-action delete" data-action="channel" data-name="${esc(c.id)}"><i class="fas fa-trash"></i></button>` : ''}
      </div>
    `).join('');
  } catch {}
}

document.getElementById('createChannelBtn').onclick = async () => {
  const name = document.getElementById('newChannelInput').value.trim();
  if (!name) return;
  try {
    await fetch('/api/admin/channels/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ name })
    });
    document.getElementById('newChannelInput').value = '';
    loadAdminChannels();
  } catch {}
};

async function deleteChannel(id) {
  if (!confirm('Delete this channel and all its messages?')) return;
  try {
    await fetch('/api/admin/channels/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ id })
    });
    loadAdminChannels();
  } catch {}
}

document.getElementById('refreshClients').onclick = loadClients;
document.getElementById('refreshBans').onclick = loadBans;
document.getElementById('refreshMessages').onclick = loadMessages;

let legalData = {};
let currentLegalTab = 'legalNotice';

async function loadLegalData() {
  try {
    const res = await fetch('/api/legal');
    legalData = await res.json();
    document.getElementById('legalEditor').value = legalData[currentLegalTab] || '';
  } catch {}
}

function showLegalTab(tab) {
  const key = tab.dataset.legal;
  currentLegalTab = key;
  document.querySelectorAll('.legal-tab').forEach(b => b.classList.remove('active'));
  tab.classList.add('active');
  document.getElementById('legalEditor').value = legalData[key] || '';
  document.getElementById('legalSaveStatus').textContent = '';
}

document.getElementById('saveLegalBtn').onclick = async () => {
  const value = document.getElementById('legalEditor').value;
  legalData[currentLegalTab] = value;
  try {
    await fetch('/api/admin/legal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ [currentLegalTab]: value })
    });
    document.getElementById('legalSaveStatus').textContent = '✓';
    setTimeout(() => document.getElementById('legalSaveStatus').textContent = '', 3000);
  } catch {}
};

const origLoadClients = loadClients;
loadClients = async function() {
  await origLoadClients();
  if (adminLoggedIn && !legalData.legalNotice && legalData.legalNotice !== '') loadLegalData();
};
loadLegalData();

setInterval(() => {
  if (adminLoggedIn) {
    loadClients();
    loadMessages();
  }
}, 3000);
