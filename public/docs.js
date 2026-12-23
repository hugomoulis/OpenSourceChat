const docsData = {
  en: {
    title: 'API Documentation',
    subtitle: 'Full REST API and WebSocket protocol reference',
    back: 'Back to admin panel',
    configTitle: 'Configuration (config.js)',
    configDesc: 'All values are editable in <code>config.js</code> Type "reload" in the console to apply.',
    configHeaders: ['Variable', 'Default', 'Description'],
    configRows: [
      ['TRUST_PROXY', 'false', 'Trust X-Forwarded-For from your reverse proxy'],
      ['ALLOWED_ORIGINS', '[]', 'Extra allowed origins'],
      ['LOG_RETENTION_DAYS', '30', 'Data retention in days'],
      ['PORT', '80', 'HTTP/WS server port'],
      ['MAX_HISTORY', '50', 'Max messages kept in memory'],
      ['MAX_MESSAGE_LENGTH', '500', 'Max message length (characters)'],
      ['RATE_LIMIT_MS', '1000', 'Min delay between 2 messages (ms)'],
      ['MIN_USERNAME_LENGTH', '2', 'Min username length'],
      ['MAX_USERNAME_LENGTH', '20', 'Max username length'],
      ['KICK_DURATION_MS', '15000', 'Kick duration (ms)'],
      ['ADMIN_MAX_ATTEMPTS', '5', 'Login attempts before lockout'],
      ['ADMIN_BLOCK_DURATION_MS', '300000', 'Lockout duration (ms)'],
      ['SERVER_NAME', '"OpenChat"', 'Display name (used everywhere)'],
      ['VERSION', '"0.0.5"', 'Server version'],
      ['LANG', '"fr"', 'Language: "fr" or "en"'],
    ],
    apiTitle: 'REST API',
    publicTitle: 'Public',
    adminTitle: 'Admin',
    authRequired: 'Auth required',
    endpoints: [
      { method: 'GET', path: '/api/config', desc: 'Returns the public server configuration.', body: null, response: '{ "serverName": "OpenChat", "version": "0.0.5", "lang": "fr", ... }' },
      { method: 'POST', path: '/api/admin/login', desc: 'Authenticate as admin. Rate-limited.', body: '{ "password": "string" }', response: '{ "success": true, "token": "hex..." }' },
      { method: 'GET', path: '/api/admin/clients', desc: 'List connected users.', body: null, response: '[{ "id": 1, "ip": "...", "username": "Hugo", "fingerprint": "..." }]' },
      { method: 'POST', path: '/api/admin/kick', desc: 'Kick a user by ID.', body: '{ "id": number }', response: null },
      { method: 'POST', path: '/api/admin/kick-user', desc: 'Kick a user by username.', body: '{ "username": "string" }', response: null },
      { method: 'POST', path: '/api/admin/ban', desc: 'Ban an IP (+ fingerprint if connected).', body: '{ "ip": "string" }', response: null },
      { method: 'POST', path: '/api/admin/ban-user', desc: 'Ban a user by username (IP + fingerprint).', body: '{ "username": "string" }', response: null },
      { method: 'POST', path: '/api/admin/unban', desc: 'Remove a ban entry by index.', body: '{ "index": number }', response: null },
      { method: 'GET', path: '/api/admin/bans', desc: 'List all ban entries.', body: null, response: '[{ "ip": "...", "fingerprint": "...", "username": "...", "date": "..." }]' },
      { method: 'POST', path: '/api/admin/warn', desc: 'Send a warning popup to a user.', body: '{ "username": "string", "message": "string" }', response: null },
      { method: 'POST', path: '/api/admin/lock', desc: 'Lock the chat. Broadcasts to all.', body: null, response: null },
      { method: 'POST', path: '/api/admin/unlock', desc: 'Unlock the chat. Broadcasts to all.', body: null, response: null },
      { method: 'GET', path: '/api/admin/lock-status', desc: 'Returns lock state.', body: null, response: '{ "locked": false }' },
      { method: 'POST', path: '/api/admin/clear-chat', desc: 'Clear chat history. Broadcasts to all.', body: null, response: null },
      { method: 'GET', path: '/api/admin/messages', desc: 'Returns all messages in history.', body: null, response: null },
      { method: 'POST', path: '/api/admin/delete-message', desc: 'Delete a message. Author is notified.', body: '{ "id": number }', response: null },
      { method: 'POST', path: '/api/admin/clear-logs', desc: 'Clear logs.txt.', body: null, response: null },
    ],
    wsTitle: 'WebSocket Protocol',
    wsDesc: 'Connection: <code>ws://localhost:PORT</code> — All messages are JSON.',
    wsClientTitle: 'Client → Server',
    wsServerTitle: 'Server → Client',
    wsMessages: [
      { type: 'setUsername', dir: '→', desc: 'Register username. Required before sending messages.' },
      { type: 'message', dir: '→', desc: 'Send a chat message.' },
      { type: 'message', dir: '←', desc: 'New chat message (broadcast).' },
      { type: 'history', dir: '←', desc: 'Message history sent on first connection.' },
      { type: 'clientCount', dir: '←', desc: 'Online user count.' },
      { type: 'chatLocked', dir: '←', desc: 'Chat lock/unlock notification.' },
      { type: 'chatCleared', dir: '←', desc: 'Chat cleared notification.' },
      { type: 'messageDeleted', dir: '←', desc: 'Message deleted notification.' },
      { type: 'banned', dir: '←', desc: 'User is banned.' },
      { type: 'kicked', dir: '←', desc: 'User is kicked.' },
      { type: 'adminAlert', dir: '←', desc: 'Admin warning/popup.' },
      { type: 'system', dir: '←', desc: 'System message.' },
    ],
    pagesTitle: 'Pages',
    pagesHeaders: ['URL', 'Description', 'Access'],
    pagesRows: [
      ['/', 'Main chat', 'Public'],
      ['/admin', 'Admin panel', 'Password'],
      ['/admin/docs', 'This documentation', 'Public'],
    ],
    filesTitle: 'Auto-generated Files',
    filesHeaders: ['File', 'Description'],
    filesRows: [
      ['history.json', 'Message history (persists across restarts)'],
      ['logs.txt', 'All sent messages log'],
      ['connections.txt', 'Connection/disconnection log'],
      ['bans.json', 'Ban entries (IP + fingerprint + username)'],
    ],
  },
  fr: {
    title: 'Documentation API',
    subtitle: "Référence complète de l'API REST et du protocole WebSocket",
    back: 'Retour au panneau admin',
    configTitle: 'Configuration (config.js)',
    configDesc: 'Toutes les valeurs sont modifiables dans <code>config.js</code> à côté de l\'exe. Tape "reload" dans la console pour appliquer.',
    configHeaders: ['Variable', 'Défaut', 'Description'],
    configRows: [
      ['TRUST_PROXY', 'false', 'Croire le X-Forwarded-For de ton proxy inverse'],
      ['ALLOWED_ORIGINS', '[]', 'Origines supplémentaires autorisées'],
      ['LOG_RETENTION_DAYS', '30', 'Durée de conservation en jours'],
      ['PORT', '80', 'Port du serveur HTTP/WS'],
      ['MAX_HISTORY', '50', 'Messages max en mémoire'],
      ['MAX_MESSAGE_LENGTH', '500', 'Longueur max d\'un message (caractères)'],
      ['RATE_LIMIT_MS', '1000', 'Délai min entre 2 messages (ms)'],
      ['MIN_USERNAME_LENGTH', '2', 'Longueur min du pseudo'],
      ['MAX_USERNAME_LENGTH', '20', 'Longueur max du pseudo'],
      ['KICK_DURATION_MS', '15000', 'Durée du kick (ms)'],
      ['ADMIN_MAX_ATTEMPTS', '5', 'Tentatives avant blocage'],
      ['ADMIN_BLOCK_DURATION_MS', '300000', 'Durée du blocage (ms)'],
      ['SERVER_NAME', '"OpenChat"', 'Nom affiché partout dans l\'UI'],
      ['VERSION', '"0.0.5"', 'Version du serveur'],
      ['LANG', '"fr"', 'Langue : "fr" ou "en"'],
    ],
    apiTitle: 'API REST',
    publicTitle: 'Public',
    adminTitle: 'Admin',
    authRequired: 'Auth requise',
    endpoints: [
      { method: 'GET', path: '/api/config', desc: 'Retourne la configuration publique du serveur.', body: null, response: '{ "serverName": "OpenChat", "version": "0.0.5", "lang": "fr", ... }' },
      { method: 'POST', path: '/api/admin/login', desc: 'Authentification admin. Rate-limité.', body: '{ "password": "string" }', response: '{ "success": true, "token": "hex..." }' },
      { method: 'GET', path: '/api/admin/clients', desc: 'Liste les utilisateurs connectés.', body: null, response: '[{ "id": 1, "ip": "...", "username": "Hugo", "fingerprint": "..." }]' },
      { method: 'POST', path: '/api/admin/kick', desc: 'Kick un utilisateur par ID.', body: '{ "id": number }', response: null },
      { method: 'POST', path: '/api/admin/kick-user', desc: 'Kick un utilisateur par pseudo.', body: '{ "username": "string" }', response: null },
      { method: 'POST', path: '/api/admin/ban', desc: 'Bannit une IP (+ fingerprint si connecté).', body: '{ "ip": "string" }', response: null },
      { method: 'POST', path: '/api/admin/ban-user', desc: 'Bannit un utilisateur par pseudo (IP + fingerprint).', body: '{ "username": "string" }', response: null },
      { method: 'POST', path: '/api/admin/unban', desc: 'Supprime une entrée de ban par index.', body: '{ "index": number }', response: null },
      { method: 'GET', path: '/api/admin/bans', desc: 'Liste toutes les entrées de ban.', body: null, response: '[{ "ip": "...", "fingerprint": "...", "username": "...", "date": "..." }]' },
      { method: 'POST', path: '/api/admin/warn', desc: 'Envoie un avertissement popup à un utilisateur.', body: '{ "username": "string", "message": "string" }', response: null },
      { method: 'POST', path: '/api/admin/lock', desc: 'Verrouille le chat. Broadcast à tous.', body: null, response: null },
      { method: 'POST', path: '/api/admin/unlock', desc: 'Déverrouille le chat. Broadcast à tous.', body: null, response: null },
      { method: 'GET', path: '/api/admin/lock-status', desc: 'Retourne l\'état du verrou.', body: null, response: '{ "locked": false }' },
      { method: 'POST', path: '/api/admin/clear-chat', desc: 'Vide l\'historique du chat. Broadcast à tous.', body: null, response: null },
      { method: 'GET', path: '/api/admin/messages', desc: 'Retourne tous les messages de l\'historique.', body: null, response: null },
      { method: 'POST', path: '/api/admin/delete-message', desc: 'Supprime un message. L\'auteur est notifié.', body: '{ "id": number }', response: null },
      { method: 'POST', path: '/api/admin/clear-logs', desc: 'Vide logs.txt.', body: null, response: null },
    ],
    wsTitle: 'Protocole WebSocket',
    wsDesc: 'Connexion : <code>ws://localhost:PORT</code> — Tous les messages sont en JSON.',
    wsClientTitle: 'Client → Serveur',
    wsServerTitle: 'Serveur → Client',
    wsMessages: [
      { type: 'setUsername', dir: '→', desc: 'Enregistre le pseudo. Obligatoire avant d\'envoyer des messages.' },
      { type: 'message', dir: '→', desc: 'Envoie un message dans le chat.' },
      { type: 'message', dir: '←', desc: 'Nouveau message (broadcast à tous).' },
      { type: 'history', dir: '←', desc: 'Historique envoyé à la première connexion.' },
      { type: 'clientCount', dir: '←', desc: 'Nombre d\'utilisateurs en ligne.' },
      { type: 'chatLocked', dir: '←', desc: 'Notification de verrouillage/déverrouillage.' },
      { type: 'chatCleared', dir: '←', desc: 'Notification de vidage du chat.' },
      { type: 'messageDeleted', dir: '←', desc: 'Notification de suppression de message.' },
      { type: 'banned', dir: '←', desc: 'L\'utilisateur est banni.' },
      { type: 'kicked', dir: '←', desc: 'L\'utilisateur est kick.' },
      { type: 'adminAlert', dir: '←', desc: 'Avertissement admin.' },
      { type: 'system', dir: '←', desc: 'Message système.' },
    ],
    pagesTitle: 'Pages',
    pagesHeaders: ['URL', 'Description', 'Accès'],
    pagesRows: [
      ['/', 'Chat principal', 'Public'],
      ['/admin', 'Panneau admin', 'Mot de passe'],
      ['/admin/docs', 'Cette documentation', 'Public'],
    ],
    filesTitle: 'Fichiers auto-générés',
    filesHeaders: ['Fichier', 'Description'],
    filesRows: [
      ['history.json', 'Historique des messages (persistant)'],
      ['logs.txt', 'Logs de tous les messages envoyés'],
      ['connections.txt', 'Logs des connexions/déconnexions'],
      ['bans.json', 'Entrées de ban (IP + fingerprint + pseudo)'],
    ],
  }
};

let currentLang = 'en';
let serverName = 'OpenSourceChat';

function renderDocs(lang) {
  currentLang = lang;
  const d = docsData[lang];
  const container = document.getElementById('docsContent');

  let html = `
  <div class="docs-header">
    <h1><i class="fas fa-book"></i> ${serverName} — ${d.title}</h1>
    <p>${d.subtitle}</p>
    <div style="margin-top:15px;">
      <a href="/admin" class="back-link"><i class="fas fa-arrow-left"></i> ${d.back}</a>
      <span class="lang-btns">
        <button class="lang-btn ${lang==='en'?'active':''}" data-lang="en">EN</button>
        <button class="lang-btn ${lang==='fr'?'active':''}" data-lang="fr">FR</button>
      </span>
    </div>
  </div>

  <div class="docs-section">
    <h2><i class="fas fa-gear"></i> ${d.configTitle}</h2>
    <p style="color:var(--muted);margin-bottom:15px;font-size:0.9rem;">${d.configDesc}</p>
    <table class="config-table">
      <tr>${d.configHeaders.map(h => `<th>${h}</th>`).join('')}</tr>
      ${d.configRows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}
    </table>
  </div>

  <div class="docs-section">
    <h2><i class="fas fa-plug"></i> ${d.apiTitle}</h2>
    <h3>${d.publicTitle}</h3>
    ${renderEndpoint(d.endpoints[0])}
    <h3>${d.adminTitle} <span class="badge badge-auth"><i class="fas fa-lock"></i> ${d.authRequired}</span></h3>
    ${d.endpoints.slice(1).map(e => renderEndpoint(e)).join('')}
  </div>

  <div class="docs-section">
    <h2><i class="fas fa-bolt"></i> ${d.wsTitle}</h2>
    <p style="color:var(--muted);margin-bottom:15px;font-size:0.9rem;">${d.wsDesc}</p>
    <h3>${d.wsClientTitle}</h3>
    ${d.wsMessages.filter(m=>m.dir==='→').map(m => renderWsMsg(m)).join('')}
    <h3>${d.wsServerTitle}</h3>
    ${d.wsMessages.filter(m=>m.dir==='←').map(m => renderWsMsg(m)).join('')}
  </div>

  <div class="docs-section">
    <h2><i class="fas fa-globe"></i> ${d.pagesTitle}</h2>
    <table class="config-table">
      <tr>${d.pagesHeaders.map(h => `<th>${h}</th>`).join('')}</tr>
      ${d.pagesRows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}
    </table>
  </div>

  <div class="docs-section">
    <h2><i class="fas fa-folder"></i> ${d.filesTitle}</h2>
    <table class="config-table">
      <tr>${d.filesHeaders.map(h => `<th>${h}</th>`).join('')}</tr>
      ${d.filesRows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}
    </table>
  </div>`;

  container.innerHTML = html;
  container.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => renderDocs(b.dataset.lang)));
  localStorage.setItem('docs_lang', lang);
}

function renderEndpoint(e) {
  const methodClass = e.method.toLowerCase();
  let bodyHtml = '';
  if (e.body) bodyHtml += `<p><strong>Body:</strong> <code>${e.body}</code></p>`;
  if (e.response) bodyHtml += `<pre>${e.response}</pre>`;
  return `
  <div class="endpoint">
    <div class="endpoint-header"><span class="method ${methodClass}">${e.method}</span><span class="endpoint-path">${e.path}</span></div>
    <div class="endpoint-desc">${e.desc}</div>
    ${bodyHtml ? `<div class="endpoint-body">${bodyHtml}</div>` : ''}
  </div>`;
}

function renderWsMsg(m) {
  return `
  <div class="ws-msg">
    <span class="ws-type">${m.type}</span><span class="ws-dir">${m.dir === '→' ? '→ Server' : '← Client'}</span>
    <div class="ws-desc">${m.desc}</div>
  </div>`;
}

fetch('/api/config').then(r => r.json()).then(c => {
  serverName = c.serverName;
  document.title = serverName + ' — API Docs';
  const savedLang = localStorage.getItem('docs_lang') || c.lang || 'en';
  renderDocs(savedLang);
}).catch(() => renderDocs('en'));
