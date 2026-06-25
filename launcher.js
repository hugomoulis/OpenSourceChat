#!/usr/bin/env node

/**
 * OpenSourceChat Launcher
 */

const path = require('path');
const http = require('http');
const readline = require('readline');

// Colors for console
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  magenta: '\x1b[35m',
  dim: '\x1b[2m'
};

function log(color, prefix, msg) {
  const time = new Date().toLocaleTimeString('fr-FR');
  console.log(`${colors.dim}[${time}]${colors.reset} ${color}${prefix}${colors.reset} ${msg}`);
}

function pause() {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    console.log('');
    rl.question('Press Enter to close...', () => { rl.close(); resolve(); });
  });
}

async function killPort(port) {
  return new Promise(resolve => {
    const { exec } = require('child_process');
    exec(`netstat -ano | findstr ":${port}" | findstr "LISTENING"`, (err, stdout) => {
      if (!stdout) { resolve(); return; }
      const lines = stdout.trim().split('\n');
      const pids = new Set();
      lines.forEach(line => {
        const parts = line.trim().split(/\s+/);
        const pid = parts[parts.length - 1];
        if (pid && pid !== '0' && pid !== String(process.pid)) pids.add(pid);
      });
      if (pids.size === 0) { resolve(); return; }
      log(colors.yellow, '[INIT]', `Port ${port} in use, freeing...`);
      pids.forEach(pid => {
        try { require('child_process').execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' }); } catch {}
      });
      setTimeout(resolve, 1000);
    });
  });
}

function banner() {
  console.clear();
  console.log(colors.cyan + colors.bright);
  console.log('  ╔══════════════════════════════════════════╗');
  console.log('  ║         OpenSourceChat Server             ║');
  console.log('  ╚══════════════════════════════════════════╝');
  console.log(colors.reset);
  console.log('');
}

// Get port from config
function getPort() {
  try {
    const configPath = require.resolve('./config.js');
    delete require.cache[configPath];
    return require('./config.js').PORT || 80;
  } catch { return 80; }
}

// Garder une référence au serveur pour pouvoir le fermer
let serverInstance = null;

function startServer() {
  const serverPath = require.resolve('./server.js');
  delete require.cache[serverPath];
  serverInstance = require('./server.js');
}

function stopServer() {
  return new Promise((resolve) => {
    if (serverInstance && serverInstance.close) {
      serverInstance.close(() => resolve());
      setTimeout(resolve, 2000);
    } else {
      resolve();
    }
  });
}

async function main() {
  try {
    banner();
    log(colors.yellow, '[INIT]', 'Starting server...');

    const port = getPort();
    await killPort(port);
    startServer();

    // Poll connected clients
    let lastDisplay = '';
    let pollInterval = setInterval(() => {
      http.get(`http://localhost:${port}/api/stats`, res => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data); const clients = parsed.users || [];
            const display = JSON.stringify(clients);
            if (display !== lastDisplay) {
              lastDisplay = display;
              console.log('');
              log(colors.green, '[USERS]', `${clients.length} user(s) connected:`);
              if (clients.length > 0) {
                clients.forEach(c => {
                  console.log(`         ${colors.cyan}#${c.id}${colors.reset} ${c.username}`);
                });
              } else {
                console.log(`         ${colors.dim}No users${colors.reset}`);
              }
              console.log('');
            }
          } catch {}
        });
      }).on('error', () => {});
    }, 3000);

    // === Console commands ===
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: '' });

    rl.on('line', async (line) => {
      const cmd = line.trim().toLowerCase();

      if (cmd === 'reload' || cmd === 'restart') {
        log(colors.yellow, '[RELOAD]', 'Stopping server...');
        clearInterval(pollInterval);
        await stopServer();
        log(colors.yellow, '[RELOAD]', 'Restarting...');
        banner();
        log(colors.yellow, '[RELOAD]', 'Starting server...');
        await killPort(getPort());
        startServer();
        lastDisplay = '';
        pollInterval = setInterval(() => {
          http.get(`http://localhost:${port}/api/stats`, res => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
              try {
                const parsed = JSON.parse(data); const clients = parsed.users || [];
                const display = JSON.stringify(clients);
                if (display !== lastDisplay) {
                  lastDisplay = display;
                  console.log('');
                  log(colors.green, '[USERS]', `${clients.length} user(s) connected:`);
                  if (clients.length > 0) {
                    clients.forEach(c => {
                      console.log(`         ${colors.cyan}#${c.id}${colors.reset} ${c.username}`);
                    });
                  } else {
                    console.log(`         ${colors.dim}No users${colors.reset}`);
                  }
                  console.log('');
                }
              } catch {}
            });
          }).on('error', () => {});
        }, 3000);
        log(colors.green, '[RELOAD]', 'Server restarted!');
      }
      else if (cmd === 'stop' || cmd === 'exit' || cmd === 'quit') {
        log(colors.red, '[STOP]', 'Stopping server...');
        process.exit(0);
      }
      else if (cmd === 'clear' || cmd === 'cls') {
        banner();
      }
      else if (cmd === 'help') {
        console.log('');
        console.log(`  ${colors.cyan}Available commands:${colors.reset}`);
        console.log(`    ${colors.green}reload${colors.reset}  — Restart the server (reloads config)`);
        console.log(`    ${colors.green}reset${colors.reset}   — Delete all data (messages, logs, bans, tracking)`);
        console.log(`    ${colors.green}stop${colors.reset}    — Stop the server`);
        console.log(`    ${colors.green}clear${colors.reset}   — Clear the console`);
        console.log(`    ${colors.green}help${colors.reset}    — Show this help`);
        console.log('');
      }
      else if (cmd === 'reset') {
        const fs = require('fs');
        const path = require('path');
        const base = process.cwd();
        const files = ['logs.txt', 'connections.txt', 'history.json', 'ip_tracking.json', 'bans.json'];
        files.forEach(f => {
          const p = path.join(base, f);
          try {
            if (f.endsWith('.json')) fs.writeFileSync(p, f === 'history.json' ? '{}' : (f === 'ip_tracking.json' ? '{}' : '[]'), 'utf8');
            else fs.writeFileSync(p, '', 'utf8');
          } catch {}
        });
        log(colors.yellow, '[RESET]', 'All data cleared (messages, logs, bans, tracking)');
        log(colors.yellow, '[RESET]', 'Type "reload" to apply');
      }
      else if (cmd) {
        log(colors.red, '[?]', `Unknown command: "${cmd}". Type "help" for the list.`);
      }
    });

  } catch (err) {
    console.log('');
    console.log(colors.red + '  ERREUR: ' + colors.reset + err.message);
    console.log('');
    console.log(colors.dim + err.stack + colors.reset);
    await pause();
    process.exit(1);
  }
}

process.on('uncaughtException', async (err) => {
  console.log('');
  console.log(colors.red + '  ERREUR CRITIQUE: ' + colors.reset + err.message);
  console.log('');
  console.log(colors.dim + err.stack + colors.reset);
  await pause();
  process.exit(1);
});

process.on('unhandledRejection', async (err) => {
  console.log('');
  console.log(colors.red + '  ERREUR: ' + colors.reset + (err?.message || err));
  await pause();
  process.exit(1);
});

main();
