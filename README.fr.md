<div align="right">

<a href="README.md">🇬🇧 English</a> | 🇫🇷 **Français**

</div>

# OpenSourceChat

Un chat léger, auto-hébergé et en temps réel. Nécessite Node.js 20 ou une version ultérieure.

## Démarrage rapide

### Prérequis
- [Node.js](https://nodejs.org/) 20 ou supérieur

### Windows
```
Double-cliquez sur START.bat
```

### Tous les systèmes d'exploitation
```bash
git clone https://github.com/hugomoulis/OpenSourceChat.git
cd OpenSourceChat
npm install
npm start
```

La console demande le mot de passe administrateur à chaque démarrage et à chaque commande `reload` (8 caractères minimum). Ouvrez ensuite `http://localhost`.

Lancez les tests avec `npm test`.

## Configuration

### 1. `config.js` : paramètres du serveur

Modifiez ce fichier, puis saisissez `reload` dans la console.

```js
module.exports = {
  PORT: 80,                        // Port du serveur
  TRUST_PROXY: false,              // true uniquement derrière votre propre reverse proxy
  ALLOWED_ORIGINS: [],             // Origines supplémentaires autorisées
  LOG_RETENTION_DAYS: 30,          // Les données plus anciennes sont supprimées
  SERVER_NAME: 'My Chat',          // Nom affiché partout dans l'interface
  LANG: 'fr',                      // 'fr' ou 'en'
  VERSION: '1.0.0',                // Affichée dans les crédits

  // Limites
  MAX_HISTORY: 50,                 // Nombre de messages conservés par salon
  MAX_MESSAGE_LENGTH: 500,         // Nombre maximal de caractères par message
  RATE_LIMIT_MS: 1000,             // Délai minimum entre deux messages (ms)
  MIN_USERNAME_LENGTH: 2,
  MAX_USERNAME_LENGTH: 20,
  KICK_DURATION_MS: 15000,         // 15 secondes

  // Sécurité
  ADMIN_MAX_ATTEMPTS: 5,           // Tentatives de connexion avant blocage
  ADMIN_BLOCK_DURATION_MS: 300000, // Blocage de 5 minutes

  // Thème (couleurs CSS)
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

  // Activation des fonctionnalités
  CREDITS: { enabled: true, showTechs: true, showVersion: true, showGithubLink: true, githubRepo: '...' },
  FEATURES: { showLegal: true, showSettings: true, showOnlineCount: true, allowUsernameChange: true },
};
```

### 2. Pages légales (panneau d'administration)

Rendez-vous sur `/admin` → onglet « Legal ». Rédigez les éléments suivants :
- **Mentions légales** : identité de la personne ou de l'organisation qui exploite l'instance
- **Politique de confidentialité** : données collectées (empreintes d'IP hachées, messages, etc.)
- **Conditions d'utilisation** : règles d'utilisation du service
- **Règles du chat** : comportement attendu des utilisateurs

Le format **Markdown** est pris en charge. Les contenus sont enregistrés dans `public/legal.json`.

> Personnalisez ces textes pour votre instance. Les textes par défaut sont des modèles contenant des champs à remplacer, comme `[Nom / Organisation]`.

### 3. Salons (panneau d'administration)

Rendez-vous sur `/admin` → onglet « Channels » pour créer ou supprimer des salons de discussion. Le salon « General » ne peut pas être supprimé.

## Sécurité

| Fonctionnalité | Description |
|----------------|-------------|
| Mot de passe administrateur | Demandé dans la console à chaque démarrage ; jamais écrit sur le disque |
| Authentification par jeton admin | Toutes les routes `/api/admin/*`, sauf la connexion, nécessitent un jeton valide pendant 1 heure |
| Protection contre les attaques par force brute | 5 échecs de connexion, puis blocage pendant 5 minutes |
| Protection contre le flood | Limites de connexions par IP, limite de trames par connexion et bannissement automatique |
| Validation des entrées | Format des pseudos, format des couleurs et trames de message limitées à 2 Ko |
| En-têtes HTTP | Content Security Policy, HSTS (effectif en HTTPS) et X-Frame-Options |
| Vérification de l'origine | Les connexions WebSocket provenant d'autres origines web sont refusées |
| Hachage des IP | HMAC-SHA256 avec un secret généré dans `.secret` (à conserver privé) |

`X-Forwarded-For` est ignoré sauf si `TRUST_PROXY` vaut `true`.

## Panneau d'administration (`/admin`)

Protégé par mot de passe. Fonctionnalités :

| Section | Actions |
|---------|---------|
| **Utilisateurs** | Liste des utilisateurs en ligne/hors ligne avec tous les pseudos connus, expulsion, bannissement et avertissement |
| **Messages** | Tous les messages de tous les salons, badge #salon, statut en ligne et modération |
| **Bannissements** | Pseudo + motif + date, levée du bannissement en un clic |
| **Actions** | Verrouiller/déverrouiller le chat, vider le chat et effacer les logs |
| **Salons** | Créer/supprimer des salons |
| **Légal** | Modifier les pages légales (Markdown) |

## Déploiement (production)

```bash
npm install -g pm2
ADMIN_PASSWORD="a-long-password" pm2 start server.js --name opensourcechat
pm2 startup
```

Sans console interactive, le mot de passe est lu depuis la variable d'environnement `ADMIN_PASSWORD`. Évitez `pm2 save`, qui écrirait cette configuration sur le disque.

### HTTPS (Nginx)

Définissez `TRUST_PROXY: true` dans `config.js` et veillez à ce que le port Node.js ne soit pas accessible depuis l'extérieur.

```nginx
server {
    listen 443 ssl;
    server_name chat.yourdomain.com;
    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://127.0.0.1:80;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection "upgrade";
        proxy_set_header X-Forwarded-For $remote_addr;
    }
}
```

## Commandes de la console

| Commande | Description |
|----------|-------------|
| `reload` | Redémarre le serveur (recharge `config.js`) |
| `reset` | Supprime toutes les données (messages, logs, bannissements et suivi) |
| `stop` | Arrête le serveur |
| `clear` | Efface la console |
| `help` | Affiche les commandes disponibles |

## Documentation de l'API

Documentation complète sur `/admin/docs`, avec un sélecteur de langue français/anglais.

## Fonctionnalités utilisateur

- Choix d'un pseudo (obligatoire, enregistré dans le navigateur)
- Chat multisalons en temps réel
- Paramètres : taille de police, couleur du pseudo (visible par tous), désactivation des notifications
- Notifications du navigateur lorsque l'onglet est inactif
- Pages légales accessibles depuis la barre latérale

## Structure du projet

```
OpenSourceChat/
├── START.bat             # Lanceur Windows
├── config.js             # À MODIFIER : tous les paramètres
├── launcher.js           # Console et commandes
├── server.js             # Point d'entrée du serveur
├── lib/                  # Chat, routes, stockage et sécurité
├── test/                 # Tests automatisés
├── package.json
├── public/
│   ├── index.html        # Interface du chat
│   ├── script.js         # Logique côté client
│   ├── admin.html        # Panneau d'administration
│   ├── admin.js          # Logique du panneau d'administration
│   ├── docs.html         # Documentation de l'API (FR/EN)
│   ├── legal.json        # Contenu légal (modifiable depuis l'admin)
│   ├── error.html        # Pages d'erreur 404/500
│   ├── i18n.js           # Traductions
│   └── style.css
├── LICENSE
└── .gitignore
```

Fichiers générés automatiquement à l'exécution (ignorés par Git) :
`logs.txt`, `connections.txt`, `history.json`, `bans.json`, `ip_tracking.json`, `channels.json`, `.secret`

## Confidentialité

- Les adresses IP et les empreintes sont stockées uniquement sous forme de hachages avec clé (données pseudonymisées, qui restent des données personnelles au sens du RGPD)
- Aucun cookie, outil d'analyse ou appel à un service tiers ; les bibliothèques sont servies par votre instance
- Les paramètres, le pseudo et une empreinte aléatoire sont conservés dans le stockage local du navigateur
- Les messages, logs et données de suivi sont supprimés après `LOG_RETENTION_DAYS` ; les bannissements sont conservés jusqu'à leur suppression

## Licence

[MIT](LICENSE), créé par [Hugo](https://github.com/hugomoulis), 2026.
