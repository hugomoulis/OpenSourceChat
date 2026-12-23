#!/usr/bin/env node

const readline = require('readline');
const { start, banner } = require('./server');
const { askAdminPassword } = require('./lib/password');

const colors = {
  reset: '\x1b[0m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  dim: '\x1b[2m',
};

let app = null;
let console_ = null;
let poll = null;
let lastUsers = '';

function log(color, prefix, message) {
  const time = new Date().toLocaleTimeString('fr-FR');
  console.log(`${colors.dim}[${time}]${colors.reset} ${color}${prefix}${colors.reset} ${message}`);
}

function showUsers() {
  const users = app.users();
  const snapshot = JSON.stringify(users);
  if (snapshot === lastUsers) return;
  lastUsers = snapshot;
  log(colors.green, '[USERS]', `${users.length} user(s) connected:`);
  users.forEach(user => console.log(`         ${colors.cyan}#${user.id}${colors.reset} ${user.username}`));
}

async function boot() {
  const password = await askAdminPassword();
  try {
    app = await start({ password });
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    throw new Error(`Port ${error.port} is already in use. Close the other program or change PORT in config.js.`);
  }
  banner(app);
  lastUsers = '[]';
  poll = setInterval(showUsers, 3000);
  listen();
}

async function shutdown() {
  clearInterval(poll);
  if (app) await app.close();
  app = null;
}

function help() {
  console.log(`  ${colors.green}reload${colors.reset}  Restart the server (reloads config, asks for a new password)`);
  console.log(`  ${colors.green}reset${colors.reset}   Delete all data (messages, logs, bans, tracking)`);
  console.log(`  ${colors.green}stop${colors.reset}    Stop the server`);
  console.log(`  ${colors.green}clear${colors.reset}   Clear the console`);
  console.log(`  ${colors.green}help${colors.reset}    Show this help`);
}

async function run(command) {
  if (command === 'reload' || command === 'restart') {
    console_.close();
    console_ = null;
    log(colors.yellow, '[RELOAD]', 'Restarting...');
    await shutdown();
    await boot();
  } else if (['stop', 'exit', 'quit'].includes(command)) {
    await shutdown();
    process.exit(0);
  } else if (command === 'reset') {
    app.reset();
    log(colors.yellow, '[RESET]', 'All data cleared (messages, logs, bans, tracking)');
  } else if (command === 'clear' || command === 'cls') {
    console.clear();
  } else if (command === 'help') {
    help();
  } else if (command) {
    log(colors.red, '[?]', `Unknown command: "${command}". Type "help" for the list.`);
  }
}

function listen() {
  if (!process.stdin.isTTY) return;
  console_ = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: '' });
  console_.on('line', line => run(line.trim().toLowerCase()).catch(fail));
  console_.on('SIGINT', () => run('stop'));
}

function fail(error) {
  console.error(`${colors.red}ERROR:${colors.reset} ${error.message}`);
  process.exit(1);
}

boot().catch(fail);
