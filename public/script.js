let ws;
let isBanned = false;
let historyLoaded = {};
let username = '';
let currentChannel = 'general';
const messagesEl = document.getElementById('messages');
const textEl = document.getElementById('text');
const sendBtn = document.getElementById('send');
const onlineCountEl = document.getElementById('onlineCount');
const connectionStatus = document.getElementById('connectionStatus');
const displayUsername = document.getElementById('displayUsername');

const usernameModal = document.getElementById('usernameModal');
const usernameInput = document.getElementById('usernameInput');
const usernameBtn = document.getElementById('usernameBtn');
const usernameError = document.getElementById('usernameError');

const USERNAME_PATTERN = /^[a-zA-Z0-9\u00C0-\u024F _-]{2,20}$/;

function escapeHtml(value) {
  const map = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[<>&"']/g, c => map[c]);
}

function askUsername(message) {
  usernameError.textContent = message;
  usernameModal.style.display = '';
}

function saveUsername(value) {
  username = value;
  localStorage.setItem('openchat_username', username);
  displayUsername.textContent = username;
  document.getElementById('settingsCurrentName').textContent = username;
}

const savedUsername = localStorage.getItem('openchat_username');
if (savedUsername && USERNAME_PATTERN.test(savedUsername)) {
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
  if (!USERNAME_PATTERN.test(val)) {
    usernameError.textContent = t('username.errorInvalid');
    return;
  }
  saveUsername(val);
  usernameModal.style.display = 'none';
  showTab('chat');
  connect();
}

function showTab(tab) {
  document.querySelectorAll('.tab-content').forEach(t => t.style.display = 'none');
  const target = document.getElementById('tab-' + tab);
  if (target) {
    target.style.display = 'flex';
  }
}

document.getElementById('navSettings').onclick = () => {
  document.querySelectorAll('.sidebar-nav .nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('navSettings').classList.add('active');
  showTab('settings');
  document.getElementById('sidebar').classList.remove('open');
};
document.getElementById('navCredits').onclick = () => {
  document.querySelectorAll('.sidebar-nav .nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('navCredits').classList.add('active');
  showTab('credits');
  document.getElementById('sidebar').classList.remove('open');
};
document.getElementById('navLegal').onclick = () => {
  document.querySelectorAll('.sidebar-nav .nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('navLegal').classList.add('active');
  showTab('legal');
  document.getElementById('sidebar').classList.remove('open');
  loadLegalContent();
};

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
  if (!USERNAME_PATTERN.test(val)) {
    successEl.textContent = t('username.errorInvalid');
    successEl.style.color = 'var(--danger)';
    return;
  }
  saveUsername(val);
  document.getElementById('newUsernameInput').value = '';
  successEl.textContent = t('settings.changeSuccess');
  successEl.style.color = 'var(--success)';
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'setUsername', user: username }));
  }
  setTimeout(() => { successEl.textContent = ''; }, 3000);
}

function connect() {
  if (isBanned) return;
  if (ws) {
    ws.onclose = null;
    ws.onerror = null;
    try { ws.close(); } catch {}
  }
  ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`);
  ws.onopen = () => {
    addSystemMsg(t('chat.connectedMsg'));
    connectionStatus.innerHTML = '<i class="fas fa-circle"></i> ' + t('chat.connected');
    connectionStatus.classList.remove('disconnected');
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
      if (msg.type === 'usernameRejected') {
        if (msg.current) saveUsername(msg.current);
        else askUsername(t('username.errorInvalid'));
      }
      if (msg.type === 'message') {
        if (msg.channel === currentChannel) addChatMsg(msg.user, msg.text, msg.time, msg.id, msg.color);
      }
      if (msg.type === 'history') {
        if (!historyLoaded[msg.channel]) {
          if (msg.channel === currentChannel) {
            msg.messages.forEach(m => addChatMsg(m.user, m.text, m.time, m.id, m.color));
          }
          historyLoaded[msg.channel] = true;
        }
      }
      if (msg.type === 'channelsList') {
        renderChannels(msg.channels);
      }
      if (msg.type === 'channelsUpdated') {
        renderChannels(msg.channels);
      }
      if (msg.type === 'clientCount') onlineCountEl.textContent = msg.count;
      if (msg.type === 'banned') {
        isBanned = true;
        addBanMsg(msg.message);
        ws.onclose = null;
        connectionStatus.innerHTML = '<i class="fas fa-ban"></i> ' + t('chat.banned');
        connectionStatus.classList.add('disconnected');
        textEl.disabled = true;
        textEl.placeholder = '';
        sendBtn.disabled = true;
      }
      if (msg.type === 'kicked') {
        addKickMsg(msg.message);
        ws.onclose = null;
        connectionStatus.innerHTML = '<i class="fas fa-shoe-prints"></i> ' + t('chat.kicked');
        connectionStatus.classList.add('disconnected');
        const delay = (msg.seconds || 15) * 1000;
        setTimeout(() => {
          connectionStatus.innerHTML = '<i class="fas fa-circle"></i> ' + t('chat.reconnecting');
          connect();
        }, delay);
      }
      if (msg.type === 'chatCleared') {
        if (!msg.channelId || msg.channelId === currentChannel) {
          messagesEl.innerHTML = '';
          addSystemMsg(t('chat.chatCleared'));
        }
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
  div.innerHTML = `<i class="fas fa-ban"></i> ${escapeHtml(text)}`;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addKickMsg(text) {
  const div = document.createElement('div');
  div.className = 'msg kicked';
  div.innerHTML = `<i class="fas fa-shoe-prints"></i> ${escapeHtml(text)}`;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addAdminAlert(text) {
  const div = document.createElement('div');
  div.className = 'msg admin-alert';
  div.innerHTML = `<i class="fas fa-bullhorn"></i> <strong>${t('chat.adminAlertPrefix')}</strong> ${escapeHtml(text)}`;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addChatMsg(user, text, time, msgId, color) {
  const div = document.createElement('div');
  div.className = 'msg user';
  if (msgId) div.setAttribute('data-msg-id', msgId);
  const timeStr = time ? new Date(time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
  const nameColor = color || 'var(--accent)';
  div.innerHTML = `
    <div class="msg-author" style="color:${nameColor}">${user}</div>
    <div class="msg-text">${text}</div>
    <div class="msg-time">${timeStr}</div>
  `;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  if (user !== username && localStorage.getItem('osc_notif_disabled') !== 'true' && document.hidden) {
    sendBrowserNotif(user, text);
  }
}

function sendBrowserNotif(user, text) {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    new Notification(user, { body: text, icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">💬</text></svg>' });
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission();
  }
}

const EMOJIS = ['😀','😂','😍','🥰','😎','😭','😅','🤔','😱','🙄','😡','🥺','😏','🤣','😊','😴','🤯','😤','🥳','🫡','👍','👎','❤️','🔥','✅','💀','🎉','🙏','💪','🤝','👀','💯','😈','👋','🤦'];

const emojiBtn = document.getElementById('emojiBtn');
const emojiPicker = document.getElementById('emojiPicker');

emojiPicker.innerHTML = EMOJIS.map(e => `<button type="button">${e}</button>`).join('');

emojiBtn.onclick = (e) => {
  e.stopPropagation();
  emojiPicker.style.display = emojiPicker.style.display === 'none' ? 'grid' : 'none';
};

document.addEventListener('click', () => { emojiPicker.style.display = 'none'; });
emojiPicker.addEventListener('click', (e) => {
  e.stopPropagation();
  const button = e.target.closest('button');
  if (button) insertEmoji(button.textContent);
});

function insertEmoji(emoji) {
  const input = document.getElementById('text');
  const pos = input.selectionStart;
  const val = input.value;
  input.value = val.slice(0, pos) + emoji + val.slice(pos);
  input.selectionStart = input.selectionEnd = pos + emoji.length;
  input.focus();
  emojiPicker.style.display = 'none';
}

sendBtn.onclick = () => sendMessage();
textEl.addEventListener('keydown', e => { if (e.key === 'Enter') sendMessage(); });

function sendMessage() {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  const text = textEl.value.trim();
  if (!text) return;
  const color = localStorage.getItem('osc_nameColor') || '#00d2d3';
  ws.send(JSON.stringify({ type: 'message', user: username, text, channel: currentChannel, color }));
  textEl.value = '';
}

(function loadPreferences() {
  const notifDisabled = localStorage.getItem('osc_notif_disabled') === 'true';
  const fontSize = localStorage.getItem('osc_fontSize') || 'normal';
  const nameColor = localStorage.getItem('osc_nameColor') || '#00d2d3';

  document.getElementById('settingNotif').checked = notifDisabled;
  document.getElementById('settingFontSize').value = fontSize;
  document.getElementById('settingNameColor').value = nameColor;

  if (!notifDisabled && 'Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }

  applyPreferences();
})();

function applyPreferences() {
  const fontSize = localStorage.getItem('osc_fontSize') || 'normal';
  const container = document.querySelector('.app-container');

  container.classList.remove('font-small', 'font-large');
  if (fontSize === 'small') container.classList.add('font-small');
  if (fontSize === 'large') container.classList.add('font-large');
}

document.getElementById('settingNotif').onchange = (e) => {
  localStorage.setItem('osc_notif_disabled', e.target.checked);
  showReloadNotice();
};
document.getElementById('settingFontSize').onchange = (e) => {
  localStorage.setItem('osc_fontSize', e.target.value);
  showReloadNotice();
};
document.getElementById('settingNameColor').oninput = (e) => {
  localStorage.setItem('osc_nameColor', e.target.value);
  showReloadNotice();
};

document.getElementById('resetColorBtn').onclick = () => {
  document.getElementById('settingNameColor').value = '#00d2d3';
  localStorage.setItem('osc_nameColor', '#00d2d3');
  showReloadNotice();
};

document.getElementById('resetSettingsBtn').onclick = () => {
  localStorage.removeItem('osc_notif_disabled');
  localStorage.removeItem('osc_fontSize');
  localStorage.removeItem('osc_nameColor');
  showReloadNotice();
};

function showReloadNotice() {
  const existing = document.getElementById('reloadNotice');
  if (existing) return;
  const notice = document.createElement('div');
  notice.id = 'reloadNotice';
  notice.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:var(--primary);color:white;padding:12px 24px;border-radius:10px;font-size:0.9rem;display:flex;align-items:center;gap:10px;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,0.3);';
  notice.innerHTML = `<span>${t('settings.reloadNotice')}</span>`;
  document.body.appendChild(notice);
  setTimeout(() => location.reload(), 1500);
}

function renderChannels(channelList) {
  const container = document.getElementById('channelsList');
  container.innerHTML = channelList.map(c => `
    <button class="nav-btn ${c.id === currentChannel ? 'active' : ''}" data-channel="${escapeHtml(c.id)}">
      <i class="fas fa-message"></i> <span>${escapeHtml(c.name)}</span>
    </button>
  `).join('');
}

document.getElementById('channelsList').addEventListener('click', e => {
  const button = e.target.closest('[data-channel]');
  if (button) switchChannel(button.dataset.channel);
});

function switchChannel(channelId) {
  currentChannel = channelId;
  messagesEl.innerHTML = '';
  historyLoaded[channelId] = false;
  document.querySelectorAll('.sidebar-nav .nav-btn').forEach(b => b.classList.remove('active'));
  const btn = document.querySelector(`[data-channel="${channelId}"]`);
  if (btn) btn.classList.add('active');
  const channelName = btn ? btn.querySelector('span').textContent : channelId;
  document.getElementById('chatTitle').textContent = channelName;
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'joinChannel', channel: channelId }));
  }
  showTab('chat');
  document.getElementById('sidebar').classList.remove('open');
}

document.getElementById('menuToggle').onclick = () => document.getElementById('sidebar').classList.toggle('open');
document.getElementById('menuToggle2').onclick = () => document.getElementById('sidebar').classList.toggle('open');
document.getElementById('menuToggle3').onclick = () => document.getElementById('sidebar').classList.toggle('open');
document.getElementById('menuToggle4').onclick = () => document.getElementById('sidebar').classList.toggle('open');

document.addEventListener('click', (e) => {
  const sidebar = document.getElementById('sidebar');
  if (sidebar.classList.contains('open') && !sidebar.contains(e.target) && !e.target.closest('.menu-toggle')) {
    sidebar.classList.remove('open');
  }
});

let currentLegalKey = 'legalNotice';

async function loadLegalContent() {
  try {
    const res = await fetch('/legal.json?' + Date.now());
    if (!res.ok) return;
    const legalData = await res.json();
    const content = legalData[currentLegalKey];
    const el = document.getElementById('legalContent');
    if (content) {
      if (window.marked && window.DOMPurify) {
        el.innerHTML = DOMPurify.sanitize(marked.parse(content));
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

document.getElementById('legalTabs').addEventListener('click', (e) => {
  const btn = e.target.closest('.legal-tab');
  if (!btn) return;
  document.querySelectorAll('#legalTabs .legal-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentLegalKey = btn.dataset.key;
  loadLegalContent();
});

(async function loadConfig() {
  try {
    const res = await fetch('/api/config');
    const config = await res.json();

    document.querySelectorAll('.server-name').forEach(el => el.textContent = config.serverName);
    document.querySelectorAll('.server-version').forEach(el => el.textContent = config.version);
    document.title = config.serverName;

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
