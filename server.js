const http = require('http');
const { loadConfig } = require('./lib/settings');
const { createStore } = require('./lib/store');
const { createAuth } = require('./lib/security');
const { createApp } = require('./lib/routes');
const { createChat } = require('./lib/chat');
const { askAdminPassword } = require('./lib/password');

async function start({ password, baseDir = __dirname, overrides = {} }) {
  const config = { ...loadConfig(baseDir), ...overrides };
  const store = createStore(baseDir, config);
  const auth = createAuth(config, password);
  let chat;
  const app = createApp({ baseDir, config, store, auth, getChat: () => chat });
  const server = http.createServer(app);

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.PORT, () => {
      server.off('error', reject);
      resolve();
    });
  });
  chat = createChat(server, config, store);
  store.purge();

  const timers = [
    setInterval(() => { auth.purge(); chat.purge(); }, 60000),
    setInterval(() => store.purge(), 3600000),
  ];

  return {
    config,
    port: server.address().port,
    users: () => chat.clients().map(({ id, username }) => ({ id, username })),
    reset: () => store.reset(),
    close() {
      timers.forEach(clearInterval);
      chat.close();
      store.flush();
      return new Promise(resolve => {
        server.close(() => resolve());
        server.closeAllConnections();
      });
    },
  };
}

function banner(app) {
  const url = `http://localhost:${app.port}`;
  console.log('='.repeat(50));
  console.log(`   ${app.config.SERVER_NAME} v${app.config.VERSION} - Server started`);
  console.log('='.repeat(50));
  console.log(`   Local URL  : ${url}`);
  console.log(`   Admin      : ${url}/admin`);
  console.log(`   API Docs   : ${url}/admin/docs`);
  console.log(`   Language   : ${app.config.LANG}`);
  console.log('='.repeat(50));
}

async function main() {
  const app = await start({ password: await askAdminPassword() });
  banner(app);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => app.close().then(() => process.exit(0)));
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = { start, banner };
