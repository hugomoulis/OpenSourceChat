// ╔══════════════════════════════════════════════════════════════╗
// ║                    TRANSLATIONS                              ║
// ╠══════════════════════════════════════════════════════════════╣
// ║  Language is set via CONFIG.LANG in server.js                ║
// ║  Available languages: 'fr', 'en'                             ║
// ╚══════════════════════════════════════════════════════════════╝

const LANGS = {

  // ============================================================
  // FRANÇAIS
  // ============================================================
  fr: {
    chat: {
      title: 'Salon général',
      placeholder: 'Écris un message...',
      placeholderLocked: '🔒 Chat verrouillé',
      connected: 'Connecté',
      disconnected: 'Déconnecté',
      banned: 'Banni',
      kicked: 'Expulsé',
      reconnecting: 'Reconnexion...',
      onlineCount: 'en ligne',
      connectedMsg: 'Connecté au serveur',
      disconnectedMsg: 'Déconnecté, reconnexion dans 5s...',
      chatCleared: "L'historique du chat a été vidé par un administrateur.",
      chatLocked: '🔒 Le chat a été verrouillé par un administrateur.',
      chatUnlocked: '🔓 Le chat a été déverrouillé.',
      chatLockedSend: '🔒 Le chat est verrouillé par un administrateur.',
      messageDeleted: '⚠️ Un de tes messages a été supprimé par un administrateur.',
      adminAlertPrefix: "Message de l'admin :",
    },
    username: {
      title: 'Choisis ton pseudo',
      description: 'Entre un pseudo pour rejoindre le chat.',
      placeholder: 'Ton pseudo...',
      button: 'Rejoindre',
      errorEmpty: 'Tu dois entrer un pseudo.',
      errorTooShort: 'Pseudo trop court (min 2 caractères).',
      errorInvalid: 'Lettres, chiffres, espaces, - et _ uniquement (20 max).',
    },
    settings: {
      title: 'Paramètres',
      changeNameTitle: 'Changer de pseudo',
      currentName: 'Ton pseudo actuel :',
      newNamePlaceholder: 'Nouveau pseudo...',
      changeButton: 'Changer',
      changeSuccess: 'Pseudo changé !',
      changeTooShort: 'Pseudo trop court (min 2 caractères).',
      notifications: 'Notifications',
      browserNotif: 'Notifications navigateur',
      disableNotif: 'Désactiver les notifications',
      notifDesc: "Reçois une notification quand un message arrive et que l'onglet n'est pas actif.",
      soundEnabled: 'Son de notification',
      appearance: 'Apparence',
      fontSize: 'Taille du texte',
      fontSmall: 'Petit',
      fontNormal: 'Normal',
      fontLarge: 'Grand',
      nameColor: 'Couleur du pseudo',
      compactMode: 'Mode compact',
      reloadNotice: 'Sauvegardé ! Rechargement...',
      resetAll: 'Remettre par défaut',
    },
    credits: {
      title: 'Crédits',
      description: 'Application de chat en temps réel créée par',
      thanks: "Merci d'utiliser OpenSourceChat ❤️",
      viewSource: 'Voir le code source',
    },
    sidebar: {
      chat: 'Salon général',
      settings: 'Paramètres',
      credits: 'Crédits',
      legal: 'Légal',
    },
    admin: {
      title: 'Panneau Admin',
      loginTitle: 'Accès administrateur',
      loginDescription: 'Entre le mot de passe pour accéder au panneau.',
      loginPlaceholder: 'Mot de passe',
      loginButton: 'Se connecter',
      loginError: 'Mot de passe incorrect',
      loginBlocked: 'Trop de tentatives. Réessaie dans 5 minutes.',
      connectionError: 'Erreur de connexion au serveur',
      navChat: 'Chat',
      navUsers: 'Utilisateurs',
      navMessages: 'Messages',
      navBans: 'Bans',
      navActions: 'Actions',
      navLegal: 'Légal',
      saveLegal: 'Enregistrer',
      usersTitle: 'Utilisateurs connectés',
      noUsers: 'Aucun utilisateur en ligne',
      noOffline: 'Aucun utilisateur hors ligne',
      online: 'En ligne',
      offline: 'Hors ligne',
      alsoKnownAs: 'Aussi connu sous :',
      allPseudos: 'Tous les pseudos :',
      lastSeen: 'Dernière connexion :',
      clickToCopy: 'Cliquer pour copier',
      notePrompt: 'Note admin pour cette IP :',
      kickBtn: 'Kick',
      banBtn: 'Ban',
      messagesTitle: 'Messages du chat',
      noMessages: "Aucun message dans l'historique",
      bansTitle: 'Utilisateurs bannis',
      noBans: 'Aucun ban',
      banIpPlaceholder: 'Entrer une IP à bannir',
      banIpBtn: 'Bannir',
      unbanBtn: 'Débannir',
      actionsTitle: 'Actions',
      clearChat: 'Vider le chat',
      lockChat: 'Verrouiller le chat',
      unlockChat: 'Déverrouiller le chat',
      clearLogs: 'Vider les logs',
      chatLockedStatus: 'Chat verrouillé',
      chatUnlockedStatus: 'Chat ouvert',
      clearChatConfirm: "Vider tout l'historique du chat ?",
      clearLogsConfirm: 'Vider les logs serveur ?',
      logsCleared: 'Logs vidés !',
      warnPrompt: 'Envoyer un avertissement :',
      kickConfirm: 'Expulser cet utilisateur ?',
      banConfirm: 'Raison du bannissement :',
    },
    legal: {
      title: 'Informations légales',
      legalNotice: 'Mentions légales',
      privacyPolicy: 'Politique de confidentialité',
      terms: 'Conditions générales d\'utilisation',
      chatRules: 'Règlement du chat',
      empty: 'Aucun contenu défini.',
    },
    errors: {
      '404Title': 'Page introuvable',
      '404Desc': "La page que tu cherches n'existe pas ou a été déplacée.",
      '500Title': 'Erreur serveur',
      '500Desc': 'Quelque chose a mal tourné de notre côté. Réessaie dans quelques instants.',
      backButton: 'Retour au chat',
    },
  },

  // ============================================================
  // ENGLISH
  // ============================================================
  en: {
    chat: {
      title: 'General',
      placeholder: 'Write a message...',
      placeholderLocked: '🔒 Chat locked',
      connected: 'Connected',
      disconnected: 'Disconnected',
      banned: 'Banned',
      kicked: 'Kicked',
      reconnecting: 'Reconnecting...',
      onlineCount: 'online',
      connectedMsg: 'Connected to server',
      disconnectedMsg: 'Disconnected, reconnecting in 5s...',
      chatCleared: 'Chat history has been cleared by an administrator.',
      chatLocked: '🔒 Chat has been locked by an administrator.',
      chatUnlocked: '🔓 Chat has been unlocked.',
      chatLockedSend: '🔒 Chat is locked by an administrator.',
      messageDeleted: '⚠️ One of your messages was deleted by an administrator.',
      adminAlertPrefix: 'Admin message:',
    },
    username: {
      title: 'Choose your username',
      description: 'Enter a username to join the chat.',
      placeholder: 'Your username...',
      button: 'Join',
      errorEmpty: 'You must enter a username.',
      errorTooShort: 'Username too short (min 2 characters).',
      errorInvalid: 'Letters, digits, spaces, - and _ only (20 max).',
    },
    settings: {
      title: 'Settings',
      changeNameTitle: 'Change username',
      currentName: 'Your current username:',
      newNamePlaceholder: 'New username...',
      changeButton: 'Change',
      changeSuccess: 'Username changed!',
      changeTooShort: 'Username too short (min 2 characters).',
      notifications: 'Notifications',
      browserNotif: 'Browser notifications',
      disableNotif: 'Disable notifications',
      notifDesc: 'Get notified when a message arrives and the tab is not active.',
      soundEnabled: 'Notification sound',
      appearance: 'Appearance',
      fontSize: 'Font size',
      fontSmall: 'Small',
      fontNormal: 'Normal',
      fontLarge: 'Large',
      nameColor: 'Username color',
      compactMode: 'Compact mode',
      reloadNotice: 'Saved! Reloading...',
      resetAll: 'Reset to defaults',
    },
    credits: {
      title: 'Credits',
      description: 'Real-time chat application created by',
      thanks: 'Thanks for using OpenSourceChat ❤️',
      viewSource: 'View source code',
    },
    sidebar: {
      chat: 'General',
      settings: 'Settings',
      credits: 'Credits',
      legal: 'Legal',
    },
    admin: {
      title: 'Admin Panel',
      loginTitle: 'Administrator access',
      loginDescription: 'Enter the password to access the panel.',
      loginPlaceholder: 'Password',
      loginButton: 'Log in',
      loginError: 'Incorrect password',
      loginBlocked: 'Too many attempts. Try again in 5 minutes.',
      connectionError: 'Server connection error',
      navChat: 'Chat',
      navUsers: 'Users',
      navMessages: 'Messages',
      navBans: 'Bans',
      navActions: 'Actions',
      navLegal: 'Legal',
      saveLegal: 'Save',
      usersTitle: 'Connected users',
      noUsers: 'No users online',
      noOffline: 'No offline users tracked',
      online: 'Online',
      offline: 'Offline',
      alsoKnownAs: 'Also known as:',
      allPseudos: 'All pseudos:',
      lastSeen: 'Last seen:',
      clickToCopy: 'Click to copy',
      notePrompt: 'Admin note for this IP:',
      kickBtn: 'Kick',
      banBtn: 'Ban',
      messagesTitle: 'Chat messages',
      noMessages: 'No messages in history',
      bansTitle: 'Banned users',
      noBans: 'No bans',
      banIpPlaceholder: 'Enter an IP to ban',
      banIpBtn: 'Ban',
      unbanBtn: 'Unban',
      actionsTitle: 'Actions',
      clearChat: 'Clear chat',
      lockChat: 'Lock chat',
      unlockChat: 'Unlock chat',
      clearLogs: 'Clear logs',
      chatLockedStatus: 'Chat locked',
      chatUnlockedStatus: 'Chat open',
      clearChatConfirm: 'Clear entire chat history?',
      clearLogsConfirm: 'Clear server logs?',
      logsCleared: 'Logs cleared!',
      warnPrompt: 'Send a warning:',
      kickConfirm: 'Kick this user?',
      banConfirm: 'Ban reason:',
    },
    legal: {
      title: 'Legal Information',
      legalNotice: 'Legal Notice',
      privacyPolicy: 'Privacy Policy',
      terms: 'Terms of Service',
      chatRules: 'Chat Rules',
      empty: 'No content defined.',
    },
    errors: {
      '404Title': 'Page not found',
      '404Desc': 'The page you are looking for does not exist or has been moved.',
      '500Title': 'Server error',
      '500Desc': 'Something went wrong on our end. Please try again later.',
      backButton: 'Back to chat',
    },
  },
};

// === Language loading ===
let I18N = LANGS.fr; // Default fallback

// Load language from server config
let langLoaded = false;
async function loadLang() {
  try {
    const res = await fetch('/api/config');
    const config = await res.json();
    if (config.lang && LANGS[config.lang]) {
      I18N = LANGS[config.lang];
    }
  } catch {}
  langLoaded = true;
  applyI18n();
}

// Helper: apply translations to DOM
function applyI18n() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const val = t(el.getAttribute('data-i18n'));
    if (val && val !== el.getAttribute('data-i18n')) el.textContent = val;
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const val = t(el.getAttribute('data-i18n-placeholder'));
    if (val && val !== el.getAttribute('data-i18n-placeholder')) el.placeholder = val;
  });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const val = t(el.getAttribute('data-i18n-title'));
    if (val && val !== el.getAttribute('data-i18n-title')) el.title = val;
  });
}

// Get translation by key path
function t(key) {
  if (!key) return '';
  const keys = key.split('.');
  let value = I18N;
  for (const k of keys) {
    if (value && value[k] !== undefined) value = value[k];
    else return key;
  }
  return value || key;
}

// Load on page init
loadLang();
