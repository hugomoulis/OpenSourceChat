const container = document.getElementById('particles');
for (let i = 0; i < 30; i++) {
  const p = document.createElement('div');
  p.className = 'particle';
  p.style.left = Math.random() * 100 + '%';
  p.style.top = Math.random() * 100 + '%';
  p.style.animationDelay = Math.random() * 6 + 's';
  p.style.animationDuration = (4 + Math.random() * 4) + 's';
  container.appendChild(p);
}

const params = new URLSearchParams(window.location.search);
const code = params.get('code') || '404';
const errorCode = document.getElementById('errorCode');
const errorIcon = document.getElementById('errorIcon');
const errorTitle = document.getElementById('errorTitle');
const errorDesc = document.getElementById('errorDesc');

if (code === '500') {
  errorCode.textContent = '500';
  errorIcon.innerHTML = '<i class="fas fa-fire"></i>';
  errorTitle.textContent = 'Erreur serveur';
  errorDesc.textContent = 'Quelque chose a mal tourné de notre côté. Réessaie dans quelques instants.';
  document.title = 'Erreur 500';
} else {
  document.title = 'Erreur 404';
}

fetch('/api/config').then(r => r.json()).then(c => {
  document.title = c.serverName + ' - Erreur ' + code;
}).catch(() => {});
